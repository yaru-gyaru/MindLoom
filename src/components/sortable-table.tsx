"use client";

import { useMemo, useState, type ReactNode } from "react";

type Direction = "asc" | "desc";
export type SortableColumn<Row> = {
  key: string;
  label: string;
  value: (row: Row) => string | number | null | undefined;
  render?: (row: Row) => ReactNode;
};

export function SortableTable<Row>({
  rows,
  columns,
  rowKey,
  minWidth = "min-w-full",
}: {
  rows: Row[];
  columns: SortableColumn<Row>[];
  rowKey: (row: Row) => string;
  minWidth?: string;
}) {
  const [sort, setSort] = useState<{ key: string; direction: Direction }>({ key: columns[0]?.key ?? "", direction: "asc" });
  const sorted = useMemo(() => {
    const column = columns.find((item) => item.key === sort.key);
    if (!column) return rows;
    const collator = new Intl.Collator("ru", { numeric: true, sensitivity: "base" });
    return [...rows].sort((left, right) => {
      const a = column.value(left);
      const b = column.value(right);
      const comparison = typeof a === "number" && typeof b === "number"
        ? a - b
        : collator.compare(String(a ?? ""), String(b ?? ""));
      return sort.direction === "asc" ? comparison : -comparison;
    });
  }, [columns, rows, sort]);

  function changeSort(key: string) {
    setSort((current) => current.key === key
      ? { key, direction: current.direction === "asc" ? "desc" : "asc" }
      : { key, direction: "asc" });
  }

  return <div className="overflow-x-auto"><table className={`w-full ${minWidth} text-left text-sm`}>
    <thead className="bg-[#17223b] text-xs uppercase tracking-wider text-[#a7b7d0]"><tr>
      {columns.map((column) => <th key={column.key} scope="col" aria-sort={sort.key === column.key ? (sort.direction === "asc" ? "ascending" : "descending") : "none"} className="px-5 py-3 font-semibold">
        <button type="button" onClick={() => changeSort(column.key)} className="inline-flex items-center gap-2 rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70e6ff]">
          {column.label}<span aria-hidden="true" className="text-[#70e6ff]">{sort.key === column.key ? (sort.direction === "asc" ? "↑" : "↓") : "↕"}</span>
        </button>
      </th>)}
    </tr></thead>
    <tbody className="divide-y divide-[#263550]">{sorted.map((row) => <tr key={rowKey(row)} className="hover:bg-[#17223b]/60">
      {columns.map((column) => <td key={column.key} className="px-5 py-4">{column.render ? column.render(row) : String(column.value(row) ?? "—")}</td>)}
    </tr>)}</tbody>
  </table></div>;
}
