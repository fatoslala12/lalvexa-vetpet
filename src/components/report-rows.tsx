"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ReportRow } from "@/lib/clinic-reports";
import { formatMoney } from "@/lib/format";

export function ReportRows({ rows }: { rows: ReportRow[] }) {
  const [kind, setKind] = useState("");
  const kinds = useMemo(() => [...new Set(rows.map((row) => row.kind))], [rows]);
  const visible = kind ? rows.filter((row) => row.kind === kind) : rows;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1">
        <button type="button" onClick={() => setKind("")} className={`rounded-full px-3 py-1 text-xs ${kind === "" ? "bg-primary text-primary-foreground" : "bg-[#f4f8f8]"}`}>
          Të gjitha
        </button>
        {kinds.map((item) => (
          <button key={item} type="button" onClick={() => setKind(item)} className={`rounded-full px-3 py-1 text-xs ${kind === item ? "bg-primary text-primary-foreground" : "bg-[#f4f8f8]"}`}>
            {item}
          </button>
        ))}
      </div>
      {visible.length === 0 && <p className="text-sm text-muted-foreground">Nuk ka të dhëna për këta filtra.</p>}
      <ol className="event-feed">
        {visible.map((row) => (
          <li key={row.id} className="event-card">
            <span className="event-kind">{row.kind}</span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">{row.subject}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{row.detail}</p>
                </div>
                <time className="shrink-0 rounded-full bg-[#132238] px-2.5 py-1 text-[11px] font-medium text-white">{row.date}</time>
              </div>
              <dl className="event-facts">
                <div><dt>Pronari</dt><dd>{row.owner || "—"}</dd></div>
                <div><dt>Përgjegjësi</dt><dd>{row.vet || "—"}</dd></div>
                <div><dt>Dega</dt><dd>{row.branch || "—"}</dd></div>
                <div><dt>Statusi</dt><dd>{row.status || "—"}</dd></div>
                <div><dt>Shuma</dt><dd>{row.amount ? formatMoney(Number(row.amount)) : "—"}</dd></div>
              </dl>
              {row.href && <Link href={row.href} className="mt-2 inline-flex text-xs font-medium text-primary">Hap regjistrimin</Link>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
