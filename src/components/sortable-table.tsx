"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState } from "react";

type CellValue = string | number | null;
export type SortableRow = Record<string, CellValue>;
export type SortableColumn = {
  key: string;
  label: string;
  sortKey?: string;
  style?: "strong" | "muted" | "role" | "answer";
  filter?: boolean;
  dateFilter?: boolean;
};

type DateRange = { preset: "all" | "3" | "7" | "30" | "custom"; from: string; to: string };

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
  const [dateRanges, setDateRanges] = useState<Record<string, DateRange>>({});
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const [filterPosition, setFilterPosition] = useState({ left: 8, top: 8 });
  const [mounted, setMounted] = useState(false);
  const filterPanelRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!filterColumn || !filterAnchor) return;
    const reposition = () => {
      const anchor = filterAnchor.getBoundingClientRect();
      const panel = filterPanelRef.current?.getBoundingClientRect();
      const width = panel?.width ?? 280;
      const height = panel?.height ?? 280;
      const left = Math.max(8, Math.min(anchor.left, window.innerWidth - width - 8));
      const below = anchor.bottom + 6;
      const top = below + height <= window.innerHeight - 8 ? below : Math.max(8, anchor.top - height - 6);
      setFilterPosition({ left, top });
    };
    reposition();
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [filterColumn, filterAnchor]);

  useEffect(() => {
    if (!filterColumn) return;
    const closeOnOutside = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !filterPanelRef.current?.contains(target) && !filterAnchor?.contains(target)) {
        setFilterColumn(null);
        setFilterAnchor(null);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFilterColumn(null);
        setFilterAnchor(null);
      }
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [filterColumn, filterAnchor]);

  const visibleRows = useMemo(() => {
    const collator = new Intl.Collator("ru", { numeric: true, sensitivity: "base" });
    return rows.filter((row) => columns.every((column) => {
      if (column.dateFilter) {
        const range = dateRanges[column.key] ?? { preset: "all", from: "", to: "" };
        const rawDate = row[column.sortKey ?? column.key];
        if (!rawDate) return range.preset === "all";
        const timestamp = new Date(String(rawDate)).getTime();
        if (!Number.isFinite(timestamp)) return false;
        if (range.preset === "3" || range.preset === "7" || range.preset === "30") {
          const days = Number(range.preset);
          const today = new Date();
          const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - days + 1).getTime();
          return timestamp >= start && timestamp <= Date.now();
        }
        if (range.preset === "custom") {
          if (range.from && timestamp < new Date(`${range.from}T00:00:00`).getTime()) return false;
          if (range.to && timestamp >= new Date(`${range.to}T00:00:00`).getTime() + 86_400_000) return false;
          return true;
        }
        return true;
      }
      return !filters[column.key] || String(row[column.key] ?? "").toLocaleLowerCase("ru").includes(filters[column.key].toLocaleLowerCase("ru"));
    }))
      .sort((left, right) => {
        const a = left[sort.key];
        const b = right[sort.key];
        const result = typeof a === "number" && typeof b === "number" ? a - b : collator.compare(String(a ?? ""), String(b ?? ""));
        return sort.direction === "asc" ? result : -result;
      });
  }, [columns, dateRanges, filters, rows, sort]);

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
              {(column.dateFilter || column.filter && filterValues.length > 0) && <button type="button" aria-label={column.dateFilter ? `Фильтр периода: ${column.label}` : `Фильтр: ${column.label}`} title={column.dateFilter ? "Выбрать период" : `Фильтр: ${column.label}`} aria-expanded={filterColumn === column.key} onClick={(event) => {
                if (filterColumn === column.key) {
                  setFilterColumn(null);
                  setFilterAnchor(null);
                } else {
                  setFilterColumn(column.key);
                  setFilterAnchor(event.currentTarget);
                }
              }} className={`rounded p-1 ${(column.dateFilter ? dateRanges[column.key]?.preset && dateRanges[column.key]?.preset !== "all" : filters[column.key]) ? "text-[#70e6ff]" : "text-[#8091aa] hover:text-white"}`}><FilterIcon /></button>}
            </span>
          </th>;
        })}
      </tr></thead>
      <tbody className="divide-y divide-[#263550]">{visibleRows.map((row) => <tr key={String(row[rowKey] ?? "")} className="h-12 hover:bg-[#17223b]/60">
        {columns.map((column) => {
          const value = row[column.key];
          const profileHref = typeof row.profile_href === "string" ? row.profile_href : null;
          if (column.style === "role") {
            const isAdmin = row.role_code === "admin";
            const banned = row.is_banned === "true";
            return <td key={column.key} className="h-12 overflow-hidden px-4 py-2"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${isAdmin ? "bg-[#332c50] text-[#c8baff]" : "bg-[#183443] text-[#8fe7f5]"}`}>{String(value ?? "—")}</span>{banned && <span className="ml-1.5 rounded-full bg-rose-950/60 px-2 py-1 text-[10px] font-semibold text-rose-200">Бан</span>}</td>;
          }
          if (column.style === "answer") {
            const answer = String(value ?? "");
            return <td key={column.key} className="min-w-72 px-4 py-3 text-[#dbe5f5]">
              {answer.trim() ? <details className="group max-w-xl">
                <summary className="cursor-pointer list-none font-semibold text-[#70e6ff] marker:hidden hover:text-white">Показать ответ <span aria-hidden="true" className="ml-1 text-xs text-[#8091aa] group-open:hidden">＋</span><span aria-hidden="true" className="ml-1 hidden text-xs text-[#8091aa] group-open:inline">−</span></summary>
                <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[#344360] bg-[#0b1425] p-3 font-mono text-xs leading-5 text-[#dbe5f5]">{answer}</pre>
              </details> : <span className="text-[#8091aa]">Пустой ответ</span>}
            </td>;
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
    {mounted && filterColumn && filterAnchor && createPortal((() => {
      const column = columns.find((item) => item.key === filterColumn);
      if (!column) return null;
      const filterValues = [...new Set(rows.map((row) => String(row[column.key] ?? "")).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ru"));
      return <div ref={filterPanelRef} style={{ left: filterPosition.left, top: filterPosition.top }} className={`fixed z-[1000] max-h-[calc(100vh-16px)] overflow-y-auto rounded-lg border border-[#344360] bg-[#10182c] normal-case tracking-normal shadow-[0_12px_36px_rgba(0,0,0,0.55)] ${column.dateFilter ? "w-64 p-3" : "min-w-48 p-2"}`}>
        {column.dateFilter ? <>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#8091aa]">Период</p>
          <div className="grid grid-cols-2 gap-1">{([ ["all", "Весь период"], ["3", "3 дня"], ["7", "7 дней"], ["30", "30 дней"] ] as const).map(([preset, label]) => <button key={preset} type="button" onClick={() => setDateRanges((current) => ({ ...current, [column.key]: { preset, from: "", to: "" } }))} className={`rounded-lg px-2 py-2 text-left text-xs font-semibold hover:bg-[#17223b] ${(dateRanges[column.key]?.preset ?? "all") === preset ? "bg-[#17223b] text-[#70e6ff]" : "text-[#dbe5f5]"}`}>{label}</button>)}</div>
          <p className="mb-1 mt-3 text-[11px] font-semibold text-[#8091aa]">Произвольный диапазон</p>
          <label className="mb-2 block text-[11px] text-[#a7b7d0]">С<input type="date" value={dateRanges[column.key]?.from ?? ""} onChange={(event) => setDateRanges((current) => ({ ...current, [column.key]: { preset: "custom", from: event.target.value, to: current[column.key]?.to ?? "" } }))} className="mt-1 w-full rounded border border-[#344360] bg-[#0b1425] px-2 py-1.5 text-xs text-[#edf4ff] outline-none focus:border-[#70e6ff]" /></label>
          <label className="block text-[11px] text-[#a7b7d0]">По<input type="date" value={dateRanges[column.key]?.to ?? ""} onChange={(event) => setDateRanges((current) => ({ ...current, [column.key]: { preset: "custom", from: current[column.key]?.from ?? "", to: event.target.value } }))} className="mt-1 w-full rounded border border-[#344360] bg-[#0b1425] px-2 py-1.5 text-xs text-[#edf4ff] outline-none focus:border-[#70e6ff]" /></label>
          {dateRanges[column.key]?.preset === "custom" && <button type="button" onClick={() => setDateRanges((current) => ({ ...current, [column.key]: { preset: "all", from: "", to: "" } }))} className="mt-2 text-xs font-semibold text-[#70e6ff] hover:text-white">Сбросить период</button>}
        </> : <>
          <input autoFocus value={filters[column.key] ?? ""} onChange={(event) => setFilters((current) => ({ ...current, [column.key]: event.target.value }))} aria-label={`Фильтр по столбцу ${column.label}`} placeholder={`Фильтр: ${column.label}`} className="mb-1 w-full rounded border border-[#344360] bg-[#0b1425] px-2 py-1.5 text-xs font-normal normal-case tracking-normal text-[#edf4ff] outline-none placeholder:text-[#71819a] focus:border-[#70e6ff]" />
          {!filters[column.key] && filterValues.length <= 20 && filterValues.map((value) => <button key={value} type="button" onClick={() => setFilters((current) => ({ ...current, [column.key]: value }))} className="block w-full truncate rounded px-2 py-1.5 text-left text-xs text-[#dbe5f5] hover:bg-[#17223b]">{value}</button>)}
          {filters[column.key] && <button type="button" onClick={() => setFilters((current) => { const next = { ...current }; delete next[column.key]; return next; })} className="block w-full rounded px-2 py-1.5 text-left text-xs text-[#70e6ff] hover:bg-[#17223b]">Сбросить фильтр</button>}
          {filterValues.length > 20 && !filters[column.key] && <p className="px-2 py-1.5 text-[11px] text-[#8091aa]">Введите часть значения в поле выше.</p>}
        </>}
      </div>;
    })(), document.body)}
  </div>;
}
