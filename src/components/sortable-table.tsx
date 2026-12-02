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
  const sorted = useMemo(() => {
    const collator = new Intl.Collator("ru", { numeric: true, sensitivity: "base" });
    return [...rows].sort((left, right) => {
      const a = left[sort.key];
      const b = right[sort.key];
      const comparison = typeof a === "number" && typeof b === "number"
        ? a - b
        : collator.compare(String(a ?? ""), String(b ?? ""));
      return sort.direction === "asc" ? comparison : -comparison;
    });
  }, [rows, sort]);

  function changeSort(column: SortableColumn) {
    const key = column.sortKey ?? column.key;
    setSort((current) => current.key === key
      ? { key, direction: current.direction === "asc" ? "desc" : "asc" }
      : { key, direction: "asc" });
  }

  return <div className="overflow-x-auto"><table className={`w-full ${minWidth} text-left text-sm`}>
    <thead className="bg-[#17223b] text-xs uppercase tracking-wider text-[#a7b7d0]"><tr>
      {columns.map((column) => {
        const key = column.sortKey ?? column.key;
        const active = sort.key === key;
        return <th key={column.key} scope="col" aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : "none"} className="px-5 py-3 font-semibold">
          <button type="button" onClick={() => changeSort(column)} className="inline-flex items-center gap-2 rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70e6ff]">
            {column.label}<span aria-hidden="true" className="text-[#70e6ff]">{active ? (sort.direction === "asc" ? "↑" : "↓") : "↕"}</span>
          </button>
        </th>;
      })}
    </tr></thead>
    <tbody className="divide-y divide-[#263550]">{sorted.map((row) => <tr key={String(row[rowKey] ?? "")} className="hover:bg-[#17223b]/60">
      {columns.map((column) => {
        const value = row[column.key];
        if (column.style === "role") {
          const isAdmin = row.role_code === "admin";
          return <td key={column.key} className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${isAdmin ? "bg-[#332c50] text-[#c8baff]" : "bg-[#183443] text-[#8fe7f5]"}`}>{String(value ?? "—")}</span></td>;
        }
        const style = column.style === "strong" ? "font-semibold text-[#edf4ff]" : column.style === "muted" ? "text-[#a7b7d0]" : "text-[#edf4ff]";
        return <td key={column.key} className={`px-5 py-4 ${style}`}>{String(value ?? "—")}</td>;
      })}</tr>)}</tbody>
  </table></div>;
}
