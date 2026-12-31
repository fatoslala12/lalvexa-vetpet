"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type DataColumn<T> = {
  key: string;
  label: string;
  value: (row: T) => string;
  render?: (row: T) => ReactNode;
};

export function DataTable<T extends { id: string }>({
  rows,
  columns,
  empty,
  searchPlaceholder = "Kërko në listë",
  exportName,
}: {
  rows: T[];
  columns: DataColumn<T>[];
  empty: string;
  searchPlaceholder?: string;
  exportName?: string;
}) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState(columns[0]?.key ?? "");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(0);
  const [density, setDensity] = useState<"compact" | "comfortable">("compact");
  const [hidden, setHidden] = useState<string[]>([]);
  const pageSize = density === "compact" ? 20 : 12;
  const visible = columns.filter((column) => !hidden.includes(column.key));

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matched = needle
      ? rows.filter((row) => columns.some((column) => column.value(row).toLowerCase().includes(needle)))
      : rows;
    const column = columns.find((item) => item.key === sortKey);
    return [...matched].sort((left, right) => {
      if (!column) return 0;
      const result = column.value(left).localeCompare(column.value(right), "sq", { numeric: true });
      return sortDir === "asc" ? result : -result;
    });
  }, [columns, query, rows, sortDir, sortKey]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const slice = filtered.slice(page * pageSize, page * pageSize + pageSize);

  function exportCsv() {
    const header = visible.map((column) => column.label).join(",");
    const body = filtered.map((row) => visible.map((column) => `"${column.value(row).replaceAll('"', '""')}"`).join(",")).join("\n");
    const blob = new Blob([`${header}\n${body}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${exportName ?? "lista"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <Input value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder={searchPlaceholder} className="h-10 lg:max-w-sm" />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setDensity((value) => value === "compact" ? "comfortable" : "compact")}>
            {density === "compact" ? "Pamje e rehatshme" : "Pamje kompakte"}
          </Button>
          {exportName && <Button type="button" variant="outline" size="sm" onClick={exportCsv}>Eksporto</Button>}
        </div>
        <details className="text-sm lg:ml-auto">
          <summary className="cursor-pointer text-muted-foreground">Kolonat</summary>
          <div className="mt-2 grid gap-1 rounded-lg border bg-card p-2">
            {columns.map((column) => (
              <label key={column.key} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={!hidden.includes(column.key)}
                  onChange={() => setHidden((current) => current.includes(column.key) ? current.filter((key) => key !== column.key) : [...current, column.key])}
                />
                {column.label}
              </label>
            ))}
          </div>
        </details>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-xl border bg-card px-4 py-10 text-center text-sm text-muted-foreground">{empty}</p>
      ) : (
        <>
          <div className="hidden overflow-auto rounded-2xl border bg-card shadow-sm md:block">
            <table className="data-table w-full min-w-[720px] text-left text-sm">
              <thead className="sticky top-0 bg-[#f4f8f8] text-xs text-muted-foreground">
                <tr>
                  {visible.map((column) => (
                    <th key={column.key} className="px-3 py-2 font-medium">
                      <button
                        type="button"
                        className="hover:text-foreground"
                        onClick={() => {
                          if (sortKey === column.key) setSortDir((value) => value === "asc" ? "desc" : "asc");
                          else {
                            setSortKey(column.key);
                            setSortDir("asc");
                          }
                        }}
                      >
                        {column.label}{sortKey === column.key ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {slice.map((row) => (
                  <tr key={row.id} className="border-t">
                    {visible.map((column) => (
                      <td key={column.key} className={density === "compact" ? "px-3 py-1.5" : "px-3 py-2.5"}>
                        {column.render ? column.render(row) : column.value(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-2 md:hidden">
            {slice.map((row) => (
              <article key={row.id} className="rounded-xl border bg-card p-3">
                {visible.map((column) => (
                  <p key={column.key} className="text-sm">
                    <span className="text-muted-foreground">{column.label}: </span>
                    {column.render ? column.render(row) : column.value(row)}
                  </p>
                ))}
              </article>
            ))}
          </div>
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <p>{filtered.length} rreshta</p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Prapa</Button>
              <span className="self-center">{page + 1} / {pages}</span>
              <Button type="button" variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => setPage((value) => value + 1)}>Para</Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
