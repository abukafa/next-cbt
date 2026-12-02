"use client";

import React, { useState, useRef } from "react";
import { Download, FileSpreadsheet, AlertCircle, CheckCircle2 } from "lucide-react";
import { Modal, Button } from "./index";
import { parseExcelFile } from "@/lib/excelHelper";

/**
 * Reusable Excel Import Modal for DataTable pages (Siswa, Guru, Bank Soal)
 */
export default function ImportExcelModal({
  isOpen,
  onClose,
  title = "Import Data Excel",
  guides = [],
  onDownloadTemplate,
  extraFields,
  mapRow,
  onSubmit,
  canSubmit = true,
  contextNotice,
}) {
  const [file, setFile] = useState(null);
  const [parsedRows, setParsedRows] = useState([]);
  const [skippedCount, setSkippedCount] = useState(0);
  const [parseError, setParseError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  const resetState = () => {
    setFile(null);
    setParsedRows([]);
    setSkippedCount(0);
    setParseError("");
    setSubmitting(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClose = () => {
    if (submitting) return;
    resetState();
    onClose?.();
  };

  const handleFileChange = async (e) => {
    const selected = e.target.files?.[0];
    setParseError("");
    setParsedRows([]);
    setSkippedCount(0);

    if (!selected) {
      setFile(null);
      return;
    }

    setFile(selected);
    try {
      const rawRows = await parseExcelFile(selected);
      if (rawRows.length === 0) {
        setParseError("File Excel kosong atau tidak memiliki baris data.");
        return;
      }

      if (typeof mapRow === "function") {
        const valid = [];
        let skipped = 0;
        for (const r of rawRows) {
          const mapped = mapRow(r);
          if (mapped) {
            valid.push(mapped);
          } else {
            skipped++;
          }
        }
        setParsedRows(valid);
        setSkippedCount(skipped);
        if (valid.length === 0) {
          setParseError(
            "Tidak ada baris valid yang sesuai format kolom. Silakan cek atau unduh template.",
          );
        }
      } else {
        setParsedRows(rawRows);
      }
    } catch (err) {
      console.error("Parse Excel error:", err);
      setParseError(err?.message || "Gagal membaca file Excel.");
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!file || parsedRows.length === 0 || !canSubmit) return;

    setSubmitting(true);
    try {
      await onSubmit(parsedRows);
      resetState();
      onClose?.();
    } catch (err) {
      console.error("Import submit error:", err);
      setParseError(err?.message || "Terjadi kesalahan saat mengimport data.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={title}>
      <form onSubmit={handleFormSubmit} className="space-y-4">
        {(guides.length > 0 || onDownloadTemplate) && (
          <div className="bg-blue-50/80 border border-blue-100 text-blue-900 p-4 rounded-xl text-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-sm">Panduan Import Excel</span>
              {onDownloadTemplate && (
                <button
                  type="button"
                  onClick={onDownloadTemplate}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-blue-700 hover:bg-blue-100 font-semibold transition-colors"
                >
                  <Download size={13} />
                  <span>Unduh Template</span>
                </button>
              )}
            </div>
            {guides.length > 0 && (
              <ul className="list-disc pl-4 space-y-1 text-blue-800 leading-relaxed">
                {guides.map((g, idx) => (
                  <li key={idx}>{g}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {contextNotice && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-2.5 rounded-lg text-xs">
            {contextNotice}
          </div>
        )}

        {extraFields}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Pilih File Excel (.xlsx / .xls / .csv)
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            disabled={submitting}
            required
            className="w-full text-sm border border-gray-300 rounded-lg p-2 bg-white file:mr-3 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100"
          />
        </div>

        {/* Instant Preview Feedback */}
        {parseError && (
          <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg text-xs">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{parseError}</span>
          </div>
        )}

        {!parseError && parsedRows.length > 0 && (
          <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 p-3 rounded-lg text-xs">
            <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
            <div className="flex items-center gap-1.5 flex-wrap">
              <FileSpreadsheet size={14} className="text-emerald-600" />
              <span>
                Terdeteksi <strong>{parsedRows.length} baris valid</strong> siap
                diimport
                {skippedCount > 0 && (
                  <span className="text-amber-700">
                    {" "}
                    ({skippedCount} baris kosong/tidak lengkap dilewati)
                  </span>
                )}
                .
              </span>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={submitting}
          >
            Batal
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={
              submitting || !file || parsedRows.length === 0 || !canSubmit
            }
          >
            {submitting
              ? "Memproses..."
              : `Mulai Import${parsedRows.length > 0 ? ` (${parsedRows.length})` : ""}`}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
