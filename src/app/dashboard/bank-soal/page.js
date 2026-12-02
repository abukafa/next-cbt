"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { useSession } from "next-auth/react";
import { fetcher } from "@/lib/fetcher";
import { DashboardLayout } from "@/components/layout";
import {
  DataTable,
  Button,
  ConfirmDialog,
  Select,
  ImportExcelModal,
} from "@/components/ui";
import {
  exportToExcel,
  downloadImportTemplate,
  buildExportFilename,
  pickExcelField,
} from "@/lib/excelHelper";
import { htmlToExcelText, cleanPlainField } from "@/lib/htmlNormalizer";

export default function BankSoalPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const userRole = session?.user?.role;
  const userKonId = session?.user?.kon_id
    ? String(session.user.kon_id)
    : "";

  const { data: soalData, isLoading, mutate } = useSWR("/api/soal", fetcher);
  const { data: guruData } = useSWR("/api/guru", fetcher);
  const { data: mapelData } = useSWR("/api/mapel", fetcher);
  const { data: kelasData } = useSWR("/api/kelas", fetcher);
  const { data: guruMapelData } = useSWR("/api/guru-mapel", fetcher);

  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [exporting, setExporting] = useState(false);

  // Import modal states
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importParams, setImportParams] = useState({
    id_guru: "",
    id_mapel: "",
    id_kelas: "",
  });

  const guruOptions = [
    { value: "", label: "-- Pilih Guru --" },
    ...(Array.isArray(guruData)
      ? [...guruData].sort((a, b) => a.nama.localeCompare(b.nama))
      : []
    ).map((guru) => ({
      value: guru.id.toString(),
      label: guru.nama,
    })),
  ];

  const mapelOptions = [
    { value: "", label: "-- Pilih Mapel --" },
    ...(Array.isArray(mapelData)
      ? [...mapelData].sort((a, b) => a.nama.localeCompare(b.nama))
      : []
    ).map((mapel) => ({
      value: mapel.id.toString(),
      label: mapel.nama,
    })),
  ];

  const kelasOptions = [
    { value: "", label: "-- Pilih Kelas --" },
    ...(Array.isArray(kelasData) ? kelasData : []).map((kelas) => ({
      value: kelas.id.toString(),
      label: kelas.kelas,
    })),
  ];

  const handleDelete = async () => {
    try {
      const res = await fetch(`/api/soal/${selectedId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setIsConfirmOpen(false);
        mutate();
      } else {
        const result = await res.json();
        alert(result.error || "Gagal menghapus soal");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleStatus = async (id, currentBobot) => {
    const newBobot = currentBobot > 0 ? 0 : 1;

    if (soalData) {
      mutate(
        soalData.map((item) =>
          item.id === id ? { ...item, bobot: newBobot } : item,
        ),
        false,
      );
    }

    try {
      const res = await fetch(`/api/soal/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bobot: newBobot }),
      });

      if (!res.ok) {
        const result = await res.json();
        alert(result.error || "Gagal mengubah status soal");
        mutate();
      }
    } catch (err) {
      console.error(err);
      mutate();
    }
  };

  const handleOpenImport = (activeFilters = {}) => {
    const prefillMapel = activeFilters.id_mapel || "";
    const prefillKelas = activeFilters.id_kelas || "";

    let prefillGuru = userRole === "guru" ? userKonId : "";
    if (!prefillGuru && prefillMapel && Array.isArray(guruMapelData)) {
      const rel = guruMapelData.find(
        (r) => String(r.id_mapel) === String(prefillMapel),
      );
      if (rel) prefillGuru = String(rel.id_guru);
    }

    setImportParams({
      id_guru: prefillGuru,
      id_mapel: prefillMapel,
      id_kelas: prefillKelas,
    });
    setIsImportModalOpen(true);
  };

  const handleDownloadTemplate = () => {
    downloadImportTemplate({
      filename: "template-import-bank-soal.xlsx",
      sheetName: "Bank Soal",
      columns: [
        { header: "Soal", key: "soal", width: 45 },
        { header: "Opsi A", key: "opsi_a", width: 24 },
        { header: "Opsi B", key: "opsi_b", width: 24 },
        { header: "Opsi C", key: "opsi_c", width: 24 },
        { header: "Opsi D", key: "opsi_d", width: 24 },
        { header: "Opsi E", key: "opsi_e", width: 24 },
        { header: "Jawaban", key: "jawaban", width: 12 },
        { header: "Bobot", key: "bobot", width: 10 },
      ],
      sampleRows: [
        {
          soal: "Jika 2x + 4 < 10, maka nilai x yang memenuhi adalah...",
          opsi_a: "x < 3",
          opsi_b: "x > 3",
          opsi_c: "x ≤ 3",
          opsi_d: "x ≥ 3",
          opsi_e: "",
          jawaban: "A",
          bobot: 1,
        },
      ],
    });
  };

  const handleExportSoal = async (targetRows, activeFilters = {}) => {
    if (exporting) return;
    if (!targetRows || targetRows.length === 0) {
      alert("Tidak ada data soal untuk diekspor.");
      return;
    }

    setExporting(true);
    try {
      const query = new URLSearchParams({ export: "1" });
      if (activeFilters.id_mapel) query.set("id_mapel", activeFilters.id_mapel);
      if (activeFilters.id_kelas) query.set("id_kelas", activeFilters.id_kelas);

      const res = await fetch(`/api/soal?${query.toString()}`);
      if (!res.ok) throw new Error("Gagal mengambil data soal lengkap.");

      const fullRows = await res.json();
      const fullById = new Map(fullRows.map((item) => [item.id, item]));

      // Preserve exact filter, search, and sort order from DataTable
      const orderedExportRows = targetRows
        .map((r) => fullById.get(r.id))
        .filter(Boolean);

      if (orderedExportRows.length === 0) {
        alert("Tidak ada data soal yang cocok untuk diekspor.");
        return;
      }

      const filterLabels = [];
      if (activeFilters.id_mapel && Array.isArray(mapelData)) {
        const m = mapelData.find(
          (item) => String(item.id) === String(activeFilters.id_mapel),
        );
        if (m) filterLabels.push(m.nama);
      }
      if (activeFilters.id_kelas && Array.isArray(kelasData)) {
        const k = kelasData.find(
          (item) => String(item.id) === String(activeFilters.id_kelas),
        );
        if (k) filterLabels.push(`kelas-${k.kelas}`);
      }

      exportToExcel({
        rows: orderedExportRows,
        sheetName: "Bank Soal",
        filename: buildExportFilename("bank-soal", filterLabels),
        columns: [
          { header: "Soal", key: "soal_text", width: 50 },
          { header: "Opsi A", key: "opsi_a_text", width: 26 },
          { header: "Opsi B", key: "opsi_b_text", width: 26 },
          { header: "Opsi C", key: "opsi_c_text", width: 26 },
          { header: "Opsi D", key: "opsi_d_text", width: 26 },
          { header: "Opsi E", key: "opsi_e_text", width: 26 },
          { header: "Jawaban", key: "jawaban", width: 10 },
          { header: "Bobot", key: "bobot", width: 10 },
          { header: "Mapel", key: "nama_mapel", width: 22 },
          { header: "Kelas", key: "nama_kelas", width: 12, asText: true },
          { header: "Guru", key: "nama_guru", width: 24 },
        ],
      });
    } catch (err) {
      console.error("Export soal error:", err);
      alert(err.message || "Gagal mengekspor bank soal.");
    } finally {
      setExporting(false);
    }
  };

  const mapSoalRow = (row) => {
    const soal = pickExcelField(row, ["Soal", "Pertanyaan", "soal"]);
    const jawaban = cleanPlainField(
      pickExcelField(row, ["Jawaban", "Kunci Jawaban", "Kunci", "jawaban"]),
    ).toUpperCase();

    if (!soal.trim()) return null;

    const bobotRaw = pickExcelField(row, ["Bobot", "bobot"]);
    const bobotParsed = bobotRaw !== "" ? parseInt(bobotRaw, 10) : 1;

    return {
      soal,
      opsi_a: pickExcelField(row, ["Opsi A", "Pilihan A", "Pil A", "A", "opsi_a"]),
      opsi_b: pickExcelField(row, ["Opsi B", "Pilihan B", "Pil B", "B", "opsi_b"]),
      opsi_c: pickExcelField(row, ["Opsi C", "Pilihan C", "Pil C", "C", "opsi_c"]),
      opsi_d: pickExcelField(row, ["Opsi D", "Pilihan D", "Pil D", "D", "opsi_d"]),
      opsi_e: pickExcelField(row, ["Opsi E", "Pilihan E", "Pil E", "E", "opsi_e"]),
      jawaban: jawaban || "A",
      bobot: !isNaN(bobotParsed) && bobotParsed >= 0 ? bobotParsed : 1,
    };
  };

  const handleImportSoal = async (validRows) => {
    const res = await fetch("/api/soal/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...importParams,
        data: validRows,
      }),
    });

    const result = await res.json();
    if (!res.ok) {
      throw new Error(result.error || "Gagal melakukan import bank soal.");
    }

    alert(result.message);
    mutate();
  };

  const columns = [
    { label: "Mapel", key: "nama_mapel" },
    {
      label: "SMT",
      key: "smt",
      width: "80px",
      render: (row) => {
        const mapel = row.nama_mapel || "";
        const smt = mapel.length > 0 ? mapel.slice(-1) : "-";
        return (
          <div className="text-center font-medium bg-gray-100 rounded px-2 py-1">
            {smt}
          </div>
        );
      },
    },
    { label: "Kelas", key: "nama_kelas" },
    {
      label: "Pertanyaan",
      key: "soal",
      render: (row) => {
        const plainText = htmlToExcelText(row.soal, { isOption: false }).replace(
          /\n+/g,
          " ",
        );

        return (
          <div className="truncate max-w-xs" title={plainText}>
            {plainText.length > 50
              ? plainText.substring(0, 50) + "..."
              : plainText}
          </div>
        );
      },
    },
    {
      label: "Status",
      key: "bobot",
      width: "120px",
      render: (row) => {
        const isAktif = row.bobot > 0;
        return (
          <div className="flex flex-col items-center gap-1">
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={isAktif}
                onChange={() => handleToggleStatus(row.id, row.bobot)}
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
            </label>
          </div>
        );
      },
    },
    {
      label: "Aksi",
      key: "action",
      width: "150px",
      render: (row) => (
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => router.push(`/dashboard/bank-soal/edit/${row.id}`)}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => {
              setSelectedId(row.id);
              setIsConfirmOpen(true);
            }}
          >
            Hapus
          </Button>
        </div>
      ),
    },
  ];

  const dataToDisplay = Array.isArray(soalData) ? soalData : [];

  const tableFilters = useMemo(() => {
    const mapelFilterOptions = (
      Array.isArray(mapelData)
        ? [...mapelData].sort((a, b) => a.nama.localeCompare(b.nama))
        : []
    ).map((m) => ({
      value: m.id.toString(),
      label: m.nama,
    }));

    const kelasFilterOptions = (Array.isArray(kelasData) ? kelasData : []).map(
      (k) => ({
        value: k.id.toString(),
        label: `Kelas ${k.kelas}`,
      }),
    );

    return [
      {
        key: "id_mapel",
        label: "Semua Mapel",
        className: "min-w-[160px]",
        options: mapelFilterOptions,
      },
      {
        key: "id_kelas",
        label: "Semua Kelas",
        className: "min-w-[130px]",
        options: kelasFilterOptions,
      },
    ];
  }, [mapelData, kelasData]);

  const canImportSoal = Boolean(
    importParams.id_guru && importParams.id_mapel && importParams.id_kelas,
  );

  return (
    <DashboardLayout>
      <div className="mb-6 flex justify-between items-center flex-wrap gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Bank Soal</h1>
        <Button onClick={() => router.push("/dashboard/bank-soal/create")}>
          + Tambah Soal
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={dataToDisplay}
        isLoading={isLoading}
        searchable={true}
        pagination={true}
        filters={tableFilters}
        showImport={true}
        importLabel="Import Bank Soal"
        importMenu={[
          {
            label: "Import Excel (.xlsx)",
            onClick: ({ filters }) => handleOpenImport(filters),
          },
          {
            label: "Download Template (.xlsx)",
            onClick: handleDownloadTemplate,
          },
        ]}
        showExport={true}
        exportLabel={exporting ? "Mengekspor..." : "Export Bank Soal"}
        exportMenu={[
          {
            label: "Export Hasil Filter (.xlsx)",
            onClick: ({ data, filters }) => handleExportSoal(data, filters),
          },
          {
            label: "Export Semua Data (.xlsx)",
            onClick: ({ allData }) => handleExportSoal(allData, {}),
          },
        ]}
      />

      <ConfirmDialog
        isOpen={isConfirmOpen}
        title="Hapus Soal"
        message="Apakah Anda yakin ingin menghapus soal ini?"
        isDangerous={true}
        onCancel={() => setIsConfirmOpen(false)}
        onConfirm={handleDelete}
      />

      <ImportExcelModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        title="Import Bank Soal"
        onDownloadTemplate={handleDownloadTemplate}
        guides={[
          "Header kolom: Soal, Opsi A s/d Opsi E, Jawaban (A–E), dan Bobot.",
          "Teks dan simbol matematika (<, >, ≤, ≥, ×, ÷, ², √) serta spasi otomatis dinormalisasi menjadi HTML bersih sama seperti input manual.",
          "Guru, Mapel, dan Kelas otomatis terisi mengikuti filter tabel yang sedang aktif (bisa diubah sebelum import).",
        ]}
        extraFields={
          <div className="space-y-3">
            <Select
              label="Guru Pembuat"
              value={importParams.id_guru}
              onChange={(e) =>
                setImportParams((prev) => ({
                  ...prev,
                  id_guru: e.target.value,
                }))
              }
              options={guruOptions}
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Mata Pelajaran"
                value={importParams.id_mapel}
                onChange={(e) =>
                  setImportParams((prev) => ({
                    ...prev,
                    id_mapel: e.target.value,
                  }))
                }
                options={mapelOptions}
                required
              />
              <Select
                label="Kelas"
                value={importParams.id_kelas}
                onChange={(e) =>
                  setImportParams((prev) => ({
                    ...prev,
                    id_kelas: e.target.value,
                  }))
                }
                options={kelasOptions}
                required
              />
            </div>
          </div>
        }
        canSubmit={canImportSoal}
        mapRow={mapSoalRow}
        onSubmit={handleImportSoal}
      />
    </DashboardLayout>
  );
}
