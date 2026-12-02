"use client";

import { useState, useMemo } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/fetcher";
import { DashboardLayout } from "@/components/layout";
import {
  DataTable,
  Button,
  Modal,
  Input,
  Select,
  ConfirmDialog,
  ImportExcelModal,
} from "@/components/ui";
import {
  exportToExcel,
  downloadImportTemplate,
  buildExportFilename,
  pickExcelField,
} from "@/lib/excelHelper";
import { cleanPlainField } from "@/lib/htmlNormalizer";

export default function SiswaPage() {
  const {
    data: siswaData,
    isLoading,
    mutate,
  } = useSWR("/api/siswa", fetcher);
  const { data: kelasData } = useSWR("/api/kelas", fetcher);
  const { data: jurusanData } = useSWR("/api/jurusan", fetcher);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importFilterContext, setImportFilterContext] = useState({});
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  const initialForm = { nis: "", nama: "", kelas: "", jurusan: "" };
  const [formData, setFormData] = useState(initialForm);
  const [isEdit, setIsEdit] = useState(false);

  const kelasOptions = [
    { value: "", label: "-- Pilih Kelas --" },
    ...(Array.isArray(kelasData) ? kelasData : []).map((kelas) => ({
      value: kelas.kelas,
      label: kelas.kelas,
    })),
  ];
  const jurusanOptions = [
    { value: "", label: "-- Pilih Jurusan --" },
    ...(Array.isArray(jurusanData) ? jurusanData : []).map((jurusan) => ({
      value: jurusan.jurusan,
      label: jurusan.jurusan,
    })),
  ];

  const handleOpenModal = (item = null) => {
    if (item) {
      setIsEdit(true);
      setSelectedId(item.id);
      setFormData({
        nis: item.nim, // legacy uses nim
        nama: item.nama,
        kelas: item.jurusan || "", // legacy stores kelas in 'jurusan'
        jurusan: item.id_jurusan || "", // legacy stores jurusan in 'id_jurusan'
      });
    } else {
      setIsEdit(false);
      setSelectedId(null);
      setFormData(initialForm);
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const url = isEdit ? `/api/siswa/${selectedId}` : "/api/siswa";
      const method = isEdit ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        setIsModalOpen(false);
        mutate();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDownloadTemplate = () => {
    downloadImportTemplate({
      filename: "template-import-siswa.xlsx",
      sheetName: "Siswa",
      columns: [
        { header: "NIS", key: "nis", width: 18, asText: true },
        { header: "Nama", key: "nama", width: 28 },
        { header: "Kelas", key: "kelas", width: 14, asText: true },
        { header: "Jurusan", key: "jurusan", width: 22 },
      ],
      sampleRows: [
        {
          nis: "0117677600",
          nama: "Budi Santoso",
          kelas: importFilterContext.jurusan || "X",
          jurusan: (Array.isArray(jurusanData) && jurusanData[0]?.jurusan) || "IPA",
        },
      ],
    });
  };

  const handleExportSiswa = (rows, activeFilters = {}) => {
    if (!rows || rows.length === 0) {
      alert("Tidak ada data siswa untuk diekspor.");
      return;
    }

    const filterLabels = [];
    if (activeFilters.jurusan) filterLabels.push(`kelas-${activeFilters.jurusan}`);
    if (activeFilters.hasUser) filterLabels.push(`status-${activeFilters.hasUser}`);

    exportToExcel({
      rows,
      sheetName: "Data Siswa",
      filename: buildExportFilename("data-siswa", filterLabels),
      columns: [
        { header: "NIS", key: "nim", width: 18, asText: true },
        { header: "Nama", key: "nama", width: 30 },
        { header: "Kelas", key: "jurusan", width: 14, asText: true },
        { header: "Jurusan", key: "id_jurusan", width: 22 },
        {
          header: "Status User",
          width: 14,
          value: (row) => (row.hasUser ? "Aktif" : "Non-aktif"),
        },
      ],
    });
  };

  const mapSiswaRow = (row) => {
    const nim = cleanPlainField(pickExcelField(row, ["NIS", "NIM", "nis", "nim"]));
    const nama = cleanPlainField(
      pickExcelField(row, ["Nama", "Nama Lengkap", "Nama Siswa", "nama"]),
    );
    if (!nim || !nama) return null;

    const kelasVal =
      cleanPlainField(pickExcelField(row, ["Kelas", "kelas"])) ||
      importFilterContext.jurusan ||
      "";
    const jurusanVal = cleanPlainField(
      pickExcelField(row, ["Jurusan", "jurusan", "id_jurusan"]),
    );

    return {
      nim,
      nama,
      jurusan: kelasVal,
      id_jurusan: jurusanVal,
    };
  };

  const handleImportSiswa = async (validRows) => {
    const res = await fetch("/api/siswa/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validRows),
    });

    const result = await res.json();
    if (!res.ok) {
      throw new Error(result.error || "Gagal melakukan import data siswa.");
    }

    alert(result.message);
    mutate();
  };

  const handleToggleUserStatus = async (siswaId, currentStatus) => {
    try {
      const res = await fetch("/api/siswa/user-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_single", siswaId }),
      });

      if (res.ok) {
        mutate();
      } else {
        const result = await res.json();
        alert(result.error || "Gagal mengubah status user.");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleAllUsers = async (targetState) => {
    const confirmMsg = targetState
      ? "Apakah Anda yakin ingin MENGAKTIFKAN semua user siswa? (Siswa yang belum punya akun akan dibuatkan akun otomatis dengan password NIS)"
      : "Apakah Anda yakin ingin MENONAKTIFKAN semua user siswa? Semua siswa tidak akan bisa login!";

    if (!confirm(confirmMsg)) return;

    try {
      const res = await fetch("/api/siswa/user-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_all", targetState }),
      });

      const result = await res.json();
      if (res.ok) {
        alert(
          targetState
            ? `Berhasil mengaktifkan ${result.count || 0} user baru.`
            : "Berhasil menonaktifkan seluruh user siswa.",
        );
        mutate();
      } else {
        alert(result.error || "Gagal melakukan aksi.");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async () => {
    try {
      const res = await fetch(`/api/siswa/${selectedId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setIsConfirmOpen(false);
        mutate();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const columns = [
    { label: "NIS", key: "nim", className: "hidden md:table-cell" },
    { label: "Nama Siswa", key: "nama" },
    { label: "Kelas", key: "jurusan" },
    {
      label: "Status User",
      key: "hasUser",
      className: "hidden md:table-cell",
      render: (row) => (
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            className="sr-only peer"
            checked={row.hasUser || false}
            onChange={() => handleToggleUserStatus(row.id, row.hasUser)}
          />
          <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-emerald-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
          <span className="ml-3 text-sm font-medium text-gray-700">
            {row.hasUser ? "Aktif" : "Non-aktif"}
          </span>
        </label>
      ),
    },
    {
      label: "Aksi",
      key: "action",
      render: (row) => (
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => handleOpenModal(row)}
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

  const tableFilters = useMemo(() => {
    const kelasFilterOptions = (Array.isArray(kelasData) ? kelasData : []).map(
      (k) => ({
        value: k.kelas,
        label: `Kelas ${k.kelas}`,
      }),
    );

    return [
      {
        key: "jurusan",
        label: "Semua Kelas",
        className: "min-w-[130px]",
        options: kelasFilterOptions,
      },
      {
        key: "hasUser",
        label: "Semua Status",
        className: "min-w-[140px]",
        options: [
          { value: "active", label: "User Aktif" },
          { value: "inactive", label: "Non-aktif" },
        ],
        filterFn: (row, val) =>
          val === "active" ? Boolean(row.hasUser) : !row.hasUser,
      },
    ];
  }, [kelasData]);

  return (
    <DashboardLayout>
      <div className="mb-6 flex justify-between items-center flex-wrap gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Data Siswa</h1>
        <div className="flex gap-2">
          <div className="flex bg-gray-100 rounded-lg p-1 overflow-hidden shadow-inner mx-2 hidden md:inline-flex">
            <button
              onClick={() => handleToggleAllUsers(true)}
              className="px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-100 hover:bg-emerald-200 rounded-l-md transition-colors"
            >
              Aktifkan Semua
            </button>
            <button
              onClick={() => handleToggleAllUsers(false)}
              className="px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-100 hover:bg-red-200 rounded-r-md transition-colors border-l border-white"
            >
              Non-aktifkan Semua
            </button>
          </div>
          <Button onClick={() => handleOpenModal()}>+ Tambah Siswa</Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={Array.isArray(siswaData) ? siswaData : []}
        isLoading={isLoading}
        searchable={true}
        pagination={true}
        filters={tableFilters}
        showImport={true}
        importLabel="Import Siswa"
        importMenu={[
          {
            label: "Import Excel (.xlsx)",
            onClick: ({ filters }) => {
              setImportFilterContext(filters || {});
              setIsImportModalOpen(true);
            },
          },
          {
            label: "Download Template (.xlsx)",
            onClick: handleDownloadTemplate,
          },
        ]}
        showExport={true}
        exportLabel="Export Siswa"
        exportMenu={[
          {
            label: "Export Hasil Filter (.xlsx)",
            onClick: ({ data, filters }) => handleExportSiswa(data, filters),
          },
          {
            label: "Export Semua Data (.xlsx)",
            onClick: ({ allData }) => handleExportSiswa(allData, {}),
          },
        ]}
      />

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={isEdit ? "Edit Siswa" : "Tambah Siswa"}
        size="lg"
      >
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <div className="md:col-span-2">
            <Input
              label="NIS"
              value={formData.nis}
              onChange={(e) =>
                setFormData({ ...formData, nis: e.target.value })
              }
              required
              placeholder="Contoh: 12345678"
            />
          </div>
          <div className="md:col-span-2">
            <Input
              label="Nama Lengkap"
              value={formData.nama}
              onChange={(e) =>
                setFormData({ ...formData, nama: e.target.value })
              }
              required
              placeholder="Contoh: Budi Santoso"
            />
          </div>
          <div className="md:col-span-1">
            <Select
              label="Kelas"
              value={formData.kelas}
              onChange={(e) =>
                setFormData({ ...formData, kelas: e.target.value })
              }
              options={kelasOptions}
              required
            />
          </div>
          <div className="md:col-span-1">
            <Select
              label="Jurusan"
              value={formData.jurusan}
              onChange={(e) =>
                setFormData({ ...formData, jurusan: e.target.value })
              }
              options={jurusanOptions}
              required
            />
          </div>
          <div className="md:col-span-2 flex justify-end gap-2 mt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary">
              Simpan
            </Button>
          </div>
        </form>
      </Modal>

      <ImportExcelModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        title="Import Data Siswa"
        onDownloadTemplate={handleDownloadTemplate}
        guides={[
          "Header kolom yang didukung: NIS (atau NIM), Nama, Kelas, dan Jurusan.",
          "Angka nol di depan NIS tetap terjaga otomatis.",
          "Siswa baru otomatis dibuatkan akun login dengan password berupa NIS (duplikat NIS otomatis dilewati).",
        ]}
        contextNotice={
          importFilterContext.jurusan
            ? `Filter Kelas "${importFilterContext.jurusan}" sedang aktif — baris Excel tanpa kolom Kelas akan otomatis diisi Kelas ${importFilterContext.jurusan}.`
            : null
        }
        mapRow={mapSiswaRow}
        onSubmit={handleImportSiswa}
      />

      <ConfirmDialog
        isOpen={isConfirmOpen}
        title="Hapus Data"
        message="Apakah Anda yakin ingin menghapus siswa ini? Data nilai dan ujian juga akan terhapus."
        isDangerous={true}
        onCancel={() => setIsConfirmOpen(false)}
        onConfirm={handleDelete}
      />
    </DashboardLayout>
  );
}
