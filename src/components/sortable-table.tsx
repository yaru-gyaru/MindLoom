"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type CellValue = string | number | null;
export type SortableRow = Record<string, CellValue>;
export type SortableColumn = {
  key: string;
  label: string;
  sortKey?: string;
  style?: "strong" | "muted" | "role";
  filter?: boolean;
};

export function SortableTable({ rows, columns, rowKey, minWidth = "min-w-full" }: {
  rows: SortableRow[];
  columns: SortableColumn[];
  rowKey: string;
  minWidth?: string;
}) {
  const preferredSort = columns.find((column) => column.key === "name" || column.key === "user_name") ?? columns[0];
  const [sort, setSort] = useState<{ key: string; direction: "asc" | "desc" }>({ key: preferredSort?.sortKey ?? preferredSort?.key ?? "", direction: "asc" });
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [filterColumn, setFilterColumn] = useState<string | null>(null);

  const visibleRows = useMemo(() => {
    const collator = new Intl.Collator("ru", { numeric: true, sensitivity: "base" });
    return rows.filter((row) => columns.every((column) => !filters[column.key] || String(row[column.key] ?? "") === filters[column.key]))
      .sort((left, right) => {
        const a = left[sort.key];
        const b = right[sort.key];
        const result = typeof a === "number" && typeof b === "number" ? a - b : collator.compare(String(a ?? ""), String(b ?? ""));
        return sort.direction === "asc" ? result : -result;
      });
  }, [columns, filters, rows, sort]);

  function selectSort(column: SortableColumn) {
    const key = column.sortKey ?? column.key;
    setSort((current) => current.key === key ? { key, direction: current.direction === "asc" ? "desc" : "asc" } : { key, direction: "asc" });
  }

  function SortArrow({ active, direction }: { active: boolean; direction: "asc" | "desc" }) {
    return <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5 shrink-0 text-[#70e6ff]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {active ? (direction === "asc" ? <path d="M8 13V3m-4 4 4-4 4 4" /> : <path d="M8 3v10m-4-4 4 4 4-4" />) : <path d="M8 7V3m-3 3 3-3 3 3M8 9v4m-3-3 3 3 3-3" />}
    </svg>;
  }

  function FilterIcon() {
    return <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 3h11L9.5 7.5v4.2l-3 1V7.5L2.5 3Z" /></svg>;
  }

  return <div className="w-full overflow-x-auto">
    <table className={`w-full table-fixed ${minWidth} text-left text-sm`}>
      <thead className="bg-[#17223b] text-xs uppercase tracking-wider text-[#a7b7d0]"><tr>
        {columns.map((column) => {
          const filterValues = [...new Set(rows.map((row) => String(row[column.key] ?? "")).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ru"));
          const sortKey = column.sortKey ?? column.key;
          const activeSort = sort.key === sortKey;
          return <th key={column.key} scope="col" aria-sort={activeSort ? sort.direction === "asc" ? "ascending" : "descending" : "none"} className={`relative whitespace-nowrap px-4 py-3 font-semibold ${column.key === rowKey || column.key.endsWith("_id") ? "w-36" : ""}`}>
            <span className="inline-flex max-w-full items-center gap-1.5">
              <button type="button" onClick={() => selectSort(column)} aria-label={`Сортировать по столбцу «${column.label}»${activeSort ? sort.direction === "asc" ? ", по возрастанию" : ", по убыванию" : ", нажмите для сортировки"}`} title={`Сортировать по столбцу «${column.label}»`} className="inline-flex max-w-full items-center gap-1.5 truncate hover:text-[#70e6ff] focus-visible:outline-2 focus-visible:outline-[#70e6ff]">
                <span className="truncate">{column.label}</span><SortArrow active={activeSort} direction={sort.direction} />
              </button>
              {column.filter && filterValues.length > 0 && <button type="button" aria-label={`Фильтр: ${column.label}`} title={`Фильтр: ${column.label}`} aria-expanded={filterColumn === column.key} onClick={() => setFilterColumn((current) => current === column.key ? null : column.key)} className={`rounded p-1 ${filters[column.key] ? "text-[#70e6ff]" : "text-[#8091aa] hover:text-white"}`}><FilterIcon /></button>}
            </span>
            {filterColumn === column.key && <div className="absolute left-2 top-full z-20 mt-1 min-w-48 rounded-lg border border-[#344360] bg-[#10182c] p-2 normal-case tracking-normal shadow-xl">
              <button type="button" onClick={() => { setFilters((current) => { const next = { ...current }; delete next[column.key]; return next; }); setFilterColumn(null); }} className="block w-full rounded px-2 py-1.5 text-left text-xs text-[#70e6ff] hover:bg-[#17223b]">Все значения</button>
              {filterValues.map((value) => <button key={value} type="button" onClick={() => { setFilters((current) => ({ ...current, [column.key]: value })); setFilterColumn(null); }} className={`block w-full truncate rounded px-2 py-1.5 text-left text-xs hover:bg-[#17223b] ${filters[column.key] === value ? "text-[#70e6ff]" : "text-[#dbe5f5]"}`}>{value}</button>)}
            </div>}
          </th>;
        })}
      </tr></thead>
      <tbody className="divide-y divide-[#263550]">{visibleRows.map((row) => <tr key={String(row[rowKey] ?? "")} className="h-12 hover:bg-[#17223b]/60">
        {columns.map((column) => {
          const value = row[column.key];
          const profileHref = typeof row.profile_href === "string" ? row.profile_href : null;
          if (column.style === "role") {
            const isAdmin = row.role_code === "admin";
            const banned = row.is_banned === true || row.is_banned === "true";
            return <td key={column.key} className="h-12 overflow-hidden px-4 py-2"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${banned ? "bg-rose-950/60 text-rose-200" : isAdmin ? "bg-[#332c50] text-[#c8baff]" : "bg-[#183443] text-[#8fe7f5]"}`}>{banned ? "Заблокирован" : String(value ?? "—")}</span></td>;
          }
          const textStyle = column.style === "strong" ? "font-semibold text-[#edf4ff]" : column.style === "muted" ? "text-[#a7b7d0]" : "text-[#edf4ff]";
          const isId = column.key === rowKey || column.key.endsWith("_id");
          if (isId && typeof value === "string") {
            const compactId = value.length > 16 ? `${value.slice(0, 8)}…${value.slice(-4)}` : value;
            return <td key={column.key} className="h-12 max-w-36 overflow-hidden px-4 py-2"><span className="flex items-center gap-2">
              {profileHref ? <Link href={profileHref} title={value} className="block max-w-full truncate whitespace-nowrap font-mono text-xs text-[#a7b7d0] hover:text-[#70e6ff]">{compactId}</Link> : <span title={value} className="block max-w-full truncate whitespace-nowrap font-mono text-xs text-[#a7b7d0]">{compactId}</span>}
              <button type="button" title="Копировать полный ID" aria-label={`Копировать ID ${value}`} onClick={() => void navigator.clipboard?.writeText(value)} className="shrink-0 text-[#71819a] hover:text-[#70e6ff]">⧉</button>
            </span></td>;
          }
          const content = <span className="block truncate" title={String(value ?? "—")}>{String(value ?? "—")}</span>;
          const profileName = column.key === "name" || column.key === "user_name";
          return <td key={column.key} className={`h-12 max-w-56 overflow-hidden whitespace-nowrap px-4 py-2 ${textStyle}`}>{profileHref && profileName ? <Link href={profileHref} className="block rounded hover:text-[#70e6ff]">{content}</Link> : content}</td>;
        })}</tr>)}
        {!visibleRows.length && <tr><td colSpan={columns.length} className="px-5 py-8 text-center text-sm text-[#8091aa]">Подходящих строк нет.</td></tr>}
      </tbody>
    </table>
  </div>;
}
