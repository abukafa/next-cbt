import * as XLSX from "xlsx";
import { cleanPlainField } from "./htmlNormalizer";

const EXCEL_MAX_CELL_LENGTH = 32000;

function truncateExcelCell(value) {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.length <= EXCEL_MAX_CELL_LENGTH) return str;
  return str.slice(0, EXCEL_MAX_CELL_LENGTH) + "... [terpotong]";
}

/**
 * Format YYYY-MM-DD date string for filenames.
 */
function getDateStamp() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Build a clean filename incorporating active filter labels.
 * Example: buildFilterFilename("bank-soal", { mapel: "Matematika", kelas: "X" })
 * -> "bank-soal_matematika_x_2026-12-02.xlsx"
 */
export function buildExportFilename(baseName, filterParts = []) {
  const slugify = (s) =>
    String(s || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

  const parts = [slugify(baseName)];
  for (const part of filterParts) {
    const slug = slugify(part);
    if (slug) parts.push(slug);
  }
  parts.push(getDateStamp());
  return `${parts.join("_")}.xlsx`;
}

/**
 * Export an array of objects to a styled .xlsx file.
 * Preserves string columns (like NIS/NIP with leading zeros) as text cells.
 *
 * @param {Object} params
 * @param {Array<Object>} params.rows - Data rows to export
 * @param {Array<{ header: string, key?: string, value?: (row, idx) => any, width?: number, asText?: boolean }>} params.columns
 * @param {string} params.filename - Output filename (.xlsx)
 * @param {string} [params.sheetName="Data"]
 */
export function exportToExcel({
  rows = [],
  columns = [],
  filename = "export.xlsx",
  sheetName = "Data",
}) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const headers = columns.map((c) => c.header);

  const aoa = [headers];
  for (let i = 0; i < safeRows.length; i++) {
    const row = safeRows[i];
    const line = columns.map((col) => {
      const rawVal =
        typeof col.value === "function" ? col.value(row, i) : row[col.key];
      if (rawVal === null || rawVal === undefined) return "";
      if (col.asText) return truncateExcelCell(String(rawVal));
      return typeof rawVal === "number" ? rawVal : truncateExcelCell(rawVal);
    });
    aoa.push(line);
  }

  const worksheet = XLSX.utils.aoa_to_sheet(aoa);

  // Force string cell type on asText columns so Excel preserves leading zeros & 18-digit NIP
  columns.forEach((col, cIdx) => {
    if (!col.asText) return;
    for (let rIdx = 1; rIdx <= safeRows.length; rIdx++) {
      const cellRef = XLSX.utils.encode_cell({ r: rIdx, c: cIdx });
      if (worksheet[cellRef]) {
        worksheet[cellRef].t = "s";
        worksheet[cellRef].z = "@";
      }
    }
  });

  // Auto-calculate sensible column widths
  worksheet["!cols"] = columns.map((col, cIdx) => {
    if (col.width) return { wch: col.width };
    let maxLen = String(col.header || "").length;
    for (let rIdx = 1; rIdx < aoa.length && rIdx <= 100; rIdx++) {
      const val = String(aoa[rIdx][cIdx] ?? "");
      const firstLineLen = val.split("\n")[0].length;
      if (firstLineLen > maxLen) maxLen = firstLineLen;
    }
    return { wch: Math.min(Math.max(maxLen + 3, 12), 55) };
  });

  const workbook = XLSX.utils.book_new();
  const safeSheetName = String(sheetName || "Data")
    .replace(/[\\/?*[\]:]/g, "")
    .slice(0, 31);
  XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName || "Data");

  const finalName = filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`;
  XLSX.writeFile(workbook, finalName);
}

/**
 * Download an Excel import template with headers and sample rows.
 */
export function downloadImportTemplate({
  columns = [],
  sampleRows = [],
  filename = "template-import.xlsx",
  sheetName = "Template",
}) {
  exportToExcel({
    rows: sampleRows,
    columns,
    filename,
    sheetName,
  });
}

/**
 * Parse an uploaded .xlsx / .xls / .csv file into normalized row objects.
 * Uses `{ raw: false, defval: "" }` so leading zeros (NIS) and 18-digit numbers (NIP)
 * or formatted dates remain exact strings as seen in Excel.
 */
export async function parseExcelFile(file) {
  if (!file) throw new Error("File tidak ditemukan.");

  const arrayBuffer = await file.arrayBuffer();
  const data = new Uint8Array(arrayBuffer);
  const workbook = XLSX.read(data, { type: "array", raw: false });

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error("File Excel tidak memiliki sheet.");
  }

  const worksheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json(worksheet, {
    raw: false,
    defval: "",
  });

  // Normalize header keys (trimmed) so accidental spaces in Excel headers still match
  return rawRows.map((row) => {
    const normalized = {};
    for (const [k, v] of Object.entries(row)) {
      const cleanKey = cleanPlainField(k);
      normalized[cleanKey] = v;
      normalized[cleanKey.toLowerCase()] = v;
    }
    return normalized;
  });
}

/**
 * Lookup the first non-empty field value across multiple possible Excel header aliases.
 */
export function pickExcelField(row, aliases = []) {
  for (const alias of aliases) {
    const val = row[alias] ?? row[alias.toLowerCase()];
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      return String(val);
    }
  }
  return "";
}
