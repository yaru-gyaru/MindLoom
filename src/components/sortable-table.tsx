"use client";

import { useMemo, useState } from "react";

type CellValue = string | number | null;
export type SortableRow = Record<string, CellValue>;
export type SortableColumn = {
  key: string;
  label: string;
  sortKey?: string;
  style?: "strong" | "muted" | "role";
};

export function SortableTable({
  rows,
  columns,
  rowKey,
  minWidth = "min-w-full",
}: {
  rows: SortableRow[];
  columns: SortableColumn[];
  rowKey: string;
  minWidth?: string;
}) {
  const [sort, setSort] = useState<{ key: string; direction: "asc" | "desc" }>({ key: columns[0]?.sortKey ?? columns[0]?.key ?? "", direction: "asc" });
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("ru");
    if (!normalizedQuery) return rows;
    return rows.filter((row) => Object.values(row).some((value) => String(value ?? "").toLocaleLowerCase("ru").includes(normalizedQuery)));
  }, [query, rows]);
  const sorted = useMemo(() => {
    const collator = new Intl.Collator("ru", { numeric: true, sensitivity: "base" });
    return [...filtered].sort((left, right) => {
      const a = left[sort.key];
      const b = right[sort.key];
      const comparison = typeof a === "number" && typeof b === "number"
        ? a - b
        : collator.compare(String(a ?? ""), String(b ?? ""));
      return sort.direction === "asc" ? comparison : -comparison;
    });
  }, [filtered, sort]);
  const sortOptions = [{ key: rowKey, label: "ID" }, ...columns.map((column) => ({ key: column.sortKey ?? column.key, label: column.label }))]
    .filter((option, index, all) => all.findIndex((candidate) => candidate.key === option.key) === index);

  return <div className="grid gap-4 p-4 lg:grid-cols-[220px_minmax(0,1fr)] lg:p-5">
    <aside className="space-y-4 rounded-xl border border-[#263550] bg-[#0d1628] p-4" aria-label="Фильтр и сортировка таблицы">
      <label className="block text-xs font-semibold uppercase tracking-wide text-[#a7b7d0]">Поиск по таблице<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ID, имя, почта…" className="mt-2 w-full rounded-lg border border-[#344360] bg-[#10182c] px-3 py-2.5 text-sm normal-case tracking-normal text-[#edf4ff] outline-none placeholder:text-[#71819a] focus:border-[#70e6ff]" /></label>
      <label className="block text-xs font-semibold uppercase tracking-wide text-[#a7b7d0]">Сортировать по<select value={sort.key} onChange={(event) => setSort((current) => ({ ...current, key: event.target.value }))} className="mt-2 w-full rounded-lg border border-[#344360] bg-[#10182c] px-3 py-2.5 text-sm normal-case tracking-normal text-[#edf4ff] outline-none focus:border-[#70e6ff]">{sortOptions.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}</select></label>
      <label className="block text-xs font-semibold uppercase tracking-wide text-[#a7b7d0]">Порядок<select value={sort.direction} onChange={(event) => setSort((current) => ({ ...current, direction: event.target.value as "asc" | "desc" }))} className="mt-2 w-full rounded-lg border border-[#344360] bg-[#10182c] px-3 py-2.5 text-sm normal-case tracking-normal text-[#edf4ff] outline-none focus:border-[#70e6ff]"><option value="asc">По возрастанию</option><option value="desc">По убыванию</option></select></label>
      <p className="text-xs text-[#8091aa]">Найдено строк: {sorted.length}</p>
    </aside>
    <div className="min-w-0 overflow-x-auto rounded-xl border border-[#263550]"><table className={`w-full ${minWidth} text-left text-sm`}>
      <thead className="bg-[#17223b] text-xs uppercase tracking-wider text-[#a7b7d0]"><tr>
        {columns.map((column) => <th key={column.key} scope="col" className={`px-5 py-3 font-semibold ${column.key === rowKey || column.key.endsWith("_id") ? "w-32" : ""}`}>{column.label}</th>)}
      </tr></thead>
      <tbody className="divide-y divide-[#263550]">{sorted.map((row) => <tr key={String(row[rowKey] ?? "")} className="hover:bg-[#17223b]/60">
        {columns.map((column) => {
          const value = row[column.key];
          if (column.style === "role") {
            const isAdmin = row.role_code === "admin";
            return <td key={column.key} className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${isAdmin ? "bg-[#332c50] text-[#c8baff]" : "bg-[#183443] text-[#8fe7f5]"}`}>{String(value ?? "—")}</span></td>;
          }
          const style = column.style === "strong" ? "font-semibold text-[#edf4ff]" : column.style === "muted" ? "text-[#a7b7d0]" : "text-[#edf4ff]";
          const isId = column.key === rowKey || column.key.endsWith("_id");
          if (isId && typeof value === "string") {
            const compactId = value.length > 16 ? `${value.slice(0, 8)}...${value.slice(-4)}` : value;
            return <td key={column.key} className="whitespace-nowrap px-5 py-4"><button type="button" title={`${value} (click to copy)`} aria-label={`Copy ID ${value}`} onClick={() => void navigator.clipboard?.writeText(value)} className="rounded font-mono text-xs text-[#a7b7d0] hover:text-[#70e6ff] focus-visible:outline-2 focus-visible:outline-[#70e6ff]">{compactId}</button></td>;
          }
          return <td key={column.key} className={`px-5 py-4 ${style}`}>{String(value ?? "-")}</td>;
        })}</tr>)}
        {!sorted.length && <tr><td colSpan={columns.length} className="px-5 py-8 text-center text-sm text-[#8091aa]">Подходящих строк нет.</td></tr>}
      </tbody>
    </table></div>
  </div>;
}
