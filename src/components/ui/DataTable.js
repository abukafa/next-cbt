"use client";

import React, { useState, useMemo } from "react";
import {
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  X,
  Filter,
  RotateCcw,
} from "lucide-react";
import { Button, LoadingSpinner, EmptyState } from "./index";

/**
 * Reusable DataTable Component with:
 * - Realtime Search across columns
 * - Column Sorting (ASC / DESC / Reset)
 * - Pagination with customizable page sizes
 * - Custom & Built-in Filters
 * - Action buttons (+ Tambah, Import, Hapus Semua, Custom Actions)
 * - Responsive UI & Loading/Empty states
 */
export default function DataTable({
  columns = [],
  data = [],
  title,
  subtitle,
  onAdd,
  addLabel = "+ Tambah",
  onImport,
  importLabel = "⬇ Import",
  onDeleteAll,
  deleteAllLabel = "🗑 Hapus Semua",
  actions,
  searchable = true,
  searchPlaceholder = "Cari data...",
  pagination = true,
  pageSize = 10,
  pageSizeOptions = [5, 10, 25, 50, 100],
  defaultSort = null, // { key: 'nama', direction: 'asc' }
  customFilter, // JSX element for custom filters
  filters = [], // [{ key: 'jurusan', label: 'Semua Jurusan', options: [{ label: 'VII', value: 'VII' }] }]
  showRowNumber = false,
  isLoading = false,
  emptyMessage = "Tidak ada data",
  emptySearchMessage = "Tidak ada data yang cocok dengan pencarian",
  className = "",
  rowClassName = "",
  onRowClick,
}) {
  // Safe data array
  const safeData = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  // States
  const [searchQuery, setSearchQuery] = useState("");
  const [sortConfig, setSortConfig] = useState(defaultSort);
  const [activeFilters, setActiveFilters] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(pageSize);

  // Reset page when search or filters change
  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
    setCurrentPage(1);
  };

  const handleClearSearch = () => {
    setSearchQuery("");
    setCurrentPage(1);
  };

  const handleFilterChange = (key, value) => {
    setActiveFilters((prev) => {
      const updated = { ...prev };
      if (!value) {
        delete updated[key];
      } else {
        updated[key] = value;
      }
      return updated;
    });
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setActiveFilters({});
    setCurrentPage(1);
  };

  // Sorting Handler
  const handleSort = (column) => {
    const isSortable =
      column.sortable !== false &&
      column.key &&
      !["action", "actions", "aksi"].includes(column.key.toLowerCase());

    if (!isSortable) return;

    setSortConfig((prev) => {
      if (!prev || prev.key !== column.key) {
        return { key: column.key, direction: "asc" };
      }
      if (prev.direction === "asc") {
        return { key: column.key, direction: "desc" };
      }
      // Reset sorting
      return null;
    });
  };

  // 1. Filter & Search Data
  const filteredData = useMemo(() => {
    let result = safeData;

    // A. Apply Column Dropdown Filters
    if (Object.keys(activeFilters).length > 0) {
      result = result.filter((row) => {
        return Object.entries(activeFilters).every(([filterKey, filterVal]) => {
          if (!filterVal) return true;
          const rowVal = row[filterKey];
          return String(rowVal).toLowerCase() === String(filterVal).toLowerCase();
        });
      });
    }

    // B. Apply Realtime Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();

      // Get searchable columns keys
      const searchableKeys = columns
        .filter((col) => col.key && col.searchable !== false)
        .map((col) => col.key);

      result = result.filter((row) => {
        // First check explicitly configured searchable columns
        for (const col of columns) {
          if (col.searchable === false || !col.key) continue;

          // If custom search extractor provided
          if (col.searchValue) {
            const extracted = col.searchValue(row);
            if (extracted && String(extracted).toLowerCase().includes(q)) {
              return true;
            }
          }

          const val = row[col.key];
          if (val !== undefined && val !== null) {
            if (String(val).toLowerCase().includes(q)) {
              return true;
            }
          }
        }

        // Also check any general string/number fields in the row object for convenience
        return Object.entries(row).some(([k, v]) => {
          if (typeof v === "string" || typeof v === "number") {
            return String(v).toLowerCase().includes(q);
          }
          return false;
        });
      });
    }

    return result;
  }, [safeData, searchQuery, activeFilters, columns]);

  // 2. Sort Data
  const sortedData = useMemo(() => {
    if (!sortConfig || !sortConfig.key) return filteredData;

    const column = columns.find((c) => c.key === sortConfig.key);
    const customSortFn = column?.sortFn;

    return [...filteredData].sort((a, b) => {
      if (customSortFn) {
        return customSortFn(a, b, sortConfig.direction);
      }

      const valA = a[sortConfig.key];
      const valB = b[sortConfig.key];

      // Handle nulls / undefined
      if (valA === null || valA === undefined) return 1;
      if (valB === null || valB === undefined) return -1;

      // Number comparison
      if (typeof valA === "number" && typeof valB === "number") {
        return sortConfig.direction === "asc" ? valA - valB : valB - valA;
      }

      // Date comparison
      if (valA instanceof Date && valB instanceof Date) {
        return sortConfig.direction === "asc"
          ? valA.getTime() - valB.getTime()
          : valB.getTime() - valA.getTime();
      }

      // Alphanumeric String comparison (Natural sort)
      const strA = String(valA);
      const strB = String(valB);
      const cmp = strA.localeCompare(strB, undefined, {
        numeric: true,
        sensitivity: "base",
      });

      return sortConfig.direction === "asc" ? cmp : -cmp;
    });
  }, [filteredData, sortConfig, columns]);

  // 3. Paginate Data
  const totalItems = sortedData.length;
  const totalPages = pagination ? Math.max(1, Math.ceil(totalItems / perPage)) : 1;
  const validCurrentPage = Math.min(currentPage, totalPages);

  const paginatedData = useMemo(() => {
    if (!pagination) return sortedData;
    const startIndex = (validCurrentPage - 1) * perPage;
    return sortedData.slice(startIndex, startIndex + perPage);
  }, [sortedData, pagination, validCurrentPage, perPage]);

  // Pagination Window Calculator (smart range of pages)
  const paginationRange = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages = [];
    if (validCurrentPage <= 4) {
      for (let i = 1; i <= 5; i++) pages.push(i);
      pages.push("...");
      pages.push(totalPages);
    } else if (validCurrentPage >= totalPages - 3) {
      pages.push(1);
      pages.push("...");
      for (let i = totalPages - 4; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      pages.push("...");
      pages.push(validCurrentPage - 1);
      pages.push(validCurrentPage);
      pages.push(validCurrentPage + 1);
      pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [validCurrentPage, totalPages]);

  // Display Item Counts
  const startItem = totalItems === 0 ? 0 : (validCurrentPage - 1) * perPage + 1;
  const endItem = Math.min(validCurrentPage * perPage, totalItems);

  const hasActiveFilterOrSearch =
    searchQuery.trim().length > 0 || Object.keys(activeFilters).length > 0;

  return (
    <div
      className={`bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col ${className}`}
    >
      {/* 1. Header Toolbar (Title & Primary Actions) */}
      {(title || subtitle || onAdd || onImport || onDeleteAll || actions) && (
        <div className="px-6 py-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white rounded-t-xl">
          <div>
            {title && (
              <h3 className="text-lg font-bold text-gray-900 leading-tight">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {actions}
            {onImport && (
              <Button size="sm" variant="secondary" onClick={onImport}>
                {importLabel}
              </Button>
            )}
            {onDeleteAll && (
              <Button size="sm" variant="danger" onClick={onDeleteAll}>
                {deleteAllLabel}
              </Button>
            )}
            {onAdd && (
              <Button size="sm" onClick={onAdd}>
                {addLabel}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* 2. Controls Toolbar (Search, Filter, PageSize) */}
      {(searchable || customFilter || filters.length > 0 || pagination) && (
        <div className="px-6 py-3.5 bg-gray-50/70 border-b border-gray-200/80 flex flex-col md:flex-row md:items-center justify-between gap-3 text-sm">
          {/* Left: Search & Filters */}
          <div className="flex items-center gap-2.5 flex-1 flex-wrap">
            {searchable && (
              <div className="relative min-w-[220px] max-w-xs flex-1">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={handleSearchChange}
                  placeholder={searchPlaceholder}
                  className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all placeholder:text-gray-400"
                />
                {searchQuery && (
                  <button
                    onClick={handleClearSearch}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5 rounded-full hover:bg-gray-100"
                    title="Hapus pencarian"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            )}

            {/* Built-in Filter Dropdowns */}
            {filters.map((f) => (
              <div key={f.key} className="relative min-w-[130px]">
                <select
                  value={activeFilters[f.key] || ""}
                  onChange={(e) => handleFilterChange(f.key, e.target.value)}
                  className="w-full py-2 pl-3 pr-8 text-sm bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all cursor-pointer text-gray-700"
                >
                  <option value="">{f.label || `Semua ${f.key}`}</option>
                  {f.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}

            {/* Custom Filter Slot */}
            {customFilter}

            {/* Reset Filter Button if active */}
            {hasActiveFilterOrSearch && (
              <button
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-gray-600 bg-white border border-gray-200 hover:bg-gray-100 rounded-lg transition-colors"
                title="Reset semua filter dan pencarian"
              >
                <RotateCcw size={12} />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Right: Page Size Selector */}
          {pagination && (
            <div className="flex items-center gap-2 self-end md:self-auto text-gray-600">
              <span className="text-xs">Baris per halaman:</span>
              <select
                value={perPage}
                onChange={(e) => {
                  setPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="py-1.5 px-2.5 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all cursor-pointer font-medium text-gray-700"
              >
                {pageSizeOptions.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* 3. Table Container */}
      <div className="overflow-x-auto min-w-0 flex-1">
        {isLoading ? (
          <div className="py-16 text-center flex flex-col items-center justify-center gap-3">
            <LoadingSpinner size="lg" />
            <p className="text-sm font-medium text-gray-500 animate-pulse">
              Memuat data...
            </p>
          </div>
        ) : safeData.length === 0 ? (
          <EmptyState message={emptyMessage} className="py-16" />
        ) : paginatedData.length === 0 ? (
          <div className="py-16 text-center px-6">
            <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3 text-gray-400">
              <Search size={22} />
            </div>
            <h4 className="text-sm font-semibold text-gray-800 mb-1">
              {emptySearchMessage}
            </h4>
            <p className="text-xs text-gray-500 max-w-sm mx-auto mb-4">
              Tidak ditemukan data yang sesuai dengan kata kunci &quot;
              <span className="font-semibold text-gray-700">{searchQuery}</span>
              &quot;.
            </p>
            <Button size="sm" variant="secondary" onClick={handleResetFilters}>
              Reset Pencarian
            </Button>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/90 border-b border-gray-200">
                {showRowNumber && (
                  <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider w-14">
                    No.
                  </th>
                )}
                {columns.map((col, cIdx) => {
                  const isSortable =
                    col.sortable !== false &&
                    col.key &&
                    !["action", "actions", "aksi"].includes(
                      col.key.toLowerCase(),
                    );
                  const isSorted = sortConfig?.key === col.key;
                  const sortDir = isSorted ? sortConfig.direction : null;

                  return (
                    <th
                      key={col.key || `col-${cIdx}`}
                      onClick={() => handleSort(col)}
                      style={{ width: col.width }}
                      className={`px-6 py-3.5 text-xs font-semibold uppercase tracking-wider transition-colors select-none ${
                        col.className || ""
                      } ${
                        isSortable
                          ? "cursor-pointer hover:bg-gray-100/80 group text-gray-700"
                          : "text-gray-600"
                      } ${
                        col.align === "center"
                          ? "text-center"
                          : col.align === "right"
                            ? "text-right"
                            : "text-left"
                      }`}
                    >
                      <div
                        className={`inline-flex items-center gap-1.5 ${
                          col.align === "center"
                            ? "justify-center"
                            : col.align === "right"
                              ? "justify-end"
                              : "justify-start"
                        }`}
                      >
                        <span>{col.label}</span>
                        {isSortable && (
                          <span className="inline-flex transition-transform">
                            {sortDir === "asc" ? (
                              <ArrowUp size={14} className="text-emerald-600" />
                            ) : sortDir === "desc" ? (
                              <ArrowDown
                                size={14}
                                className="text-emerald-600"
                              />
                            ) : (
                              <ArrowUpDown
                                size={13}
                                className="text-gray-300 opacity-60 group-hover:opacity-100 group-hover:text-gray-500"
                              />
                            )}
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {paginatedData.map((row, rIdx) => {
                const rowIndex = (validCurrentPage - 1) * perPage + rIdx;
                const customRowClass =
                  typeof rowClassName === "function"
                    ? rowClassName(row, rowIndex)
                    : rowClassName;

                return (
                  <tr
                    key={row.id || `row-${rowIndex}`}
                    onClick={() => onRowClick && onRowClick(row, rowIndex)}
                    className={`hover:bg-emerald-50/30 transition-colors ${
                      onRowClick ? "cursor-pointer" : ""
                    } ${customRowClass}`}
                  >
                    {showRowNumber && (
                      <td className="px-4 py-3.5 text-center text-xs text-gray-500 font-medium whitespace-nowrap">
                        {rowIndex + 1}
                      </td>
                    )}
                    {columns.map((col, cIdx) => (
                      <td
                        key={`${row.id || rowIndex}-${col.key || cIdx}`}
                        className={`px-6 py-3.5 text-sm text-gray-800 ${
                          col.className || ""
                        } ${
                          col.align === "center"
                            ? "text-center"
                            : col.align === "right"
                              ? "text-right"
                              : "text-left"
                        }`}
                      >
                        {col.render ? col.render(row, rowIndex) : row[col.key]}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* 4. Footer Pagination Controls */}
      {pagination && !isLoading && totalItems > 0 && (
        <div className="px-6 py-3.5 bg-gray-50/60 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-600">
          <div>
            Menampilkan <span className="font-semibold text-gray-800">{startItem}</span> -{" "}
            <span className="font-semibold text-gray-800">{endItem}</span> dari{" "}
            <span className="font-semibold text-gray-800">{totalItems}</span> data
            {safeData.length !== totalItems && (
              <span className="text-gray-400 ml-1">
                (difilter dari {safeData.length} total)
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {/* First Page */}
            <button
              onClick={() => setCurrentPage(1)}
              disabled={validCurrentPage === 1}
              className="p-1.5 rounded-md hover:bg-gray-200 disabled:opacity-30 disabled:hover:bg-transparent transition-colors text-gray-600"
              title="Halaman Pertama"
            >
              <ChevronsLeft size={16} />
            </button>

            {/* Prev Page */}
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={validCurrentPage === 1}
              className="p-1.5 rounded-md hover:bg-gray-200 disabled:opacity-30 disabled:hover:bg-transparent transition-colors text-gray-600"
              title="Halaman Sebelumnya"
            >
              <ChevronLeft size={16} />
            </button>

            {/* Page Number Buttons */}
            <div className="flex items-center gap-1 mx-1">
              {paginationRange.map((p, idx) => {
                if (p === "...") {
                  return (
                    <span
                      key={`ellipsis-${idx}`}
                      className="px-2 py-1 text-gray-400 select-none"
                    >
                      ...
                    </span>
                  );
                }

                const isActive = p === validCurrentPage;
                return (
                  <button
                    key={`page-${p}`}
                    onClick={() => setCurrentPage(p)}
                    className={`min-w-[28px] h-7 px-2 text-xs font-semibold rounded-md transition-all ${
                      isActive
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "text-gray-700 hover:bg-gray-200 bg-white border border-gray-200"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>

            {/* Next Page */}
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={validCurrentPage === totalPages}
              className="p-1.5 rounded-md hover:bg-gray-200 disabled:opacity-30 disabled:hover:bg-transparent transition-colors text-gray-600"
              title="Halaman Selanjutnya"
            >
              <ChevronRight size={16} />
            </button>

            {/* Last Page */}
            <button
              onClick={() => setCurrentPage(totalPages)}
              disabled={validCurrentPage === totalPages}
              className="p-1.5 rounded-md hover:bg-gray-200 disabled:opacity-30 disabled:hover:bg-transparent transition-colors text-gray-600"
              title="Halaman Terakhir"
            >
              <ChevronsRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
