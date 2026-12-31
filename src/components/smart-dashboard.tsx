"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatMoney } from "@/lib/format";
import { AnimatedValue } from "@/components/animated-value";
import { BarListChart, CompareChart } from "@/components/dashboard-charts";

type DashboardPayload = {
  days: number;
  kpis: { key: string; label: string; value: number; hint: string; money?: boolean; previous?: number; href?: string }[];
  agenda: { id: string; time: string; title: string; detail: string; href: string }[];
  drafts: { id: string; title: string; detail: string; href: string }[];
  activity: { id: string; title: string; detail: string; at: string }[];
  charts: {
    visitsByMonth: { label: string; value: number }[];
    revenueByService: { label: string; value: number }[];
    species: { label: string; value: number }[];
    vetLoad: { label: string; value: number }[];
    services: { label: string; value: number }[];
    branches: { label: string; value: number }[];
    comparison: { label: string; current: number; previous: number }[];
  };
  visibleCharts: string[];
  generatedAt: string;
};

export function SmartDashboard({ initial, branchId }: { initial: DashboardPayload; branchId?: string }) {
  const [data, setData] = useState(initial);
  const [days, setDays] = useState(initial.days || 30);

  useEffect(() => {
    const params = new URLSearchParams({ days: String(days) });
    if (branchId) params.set("branchId", branchId);
    const load = async () => {
      const response = await fetch(`/api/dashboard?${params.toString()}`);
      if (!response.ok) return;
      setData(await response.json());
    };
    void load();
    const timer = window.setInterval(() => { void load(); }, 20000);
    return () => window.clearInterval(timer);
  }, [branchId, days]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">Përditësuar nga databaza · {new Date(data.generatedAt).toLocaleTimeString("sq-AL", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/Tirane" })}</p>
        <div className="flex gap-1 rounded-full border bg-card p-1">
          {[7, 30, 90].map((value) => (
            <button key={value} type="button" onClick={() => setDays(value)} className={`rounded-full px-3 py-1 text-sm transition ${days === value ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
              {value} ditë
            </button>
          ))}
        </div>
      </div>
      <div className="reveal-stagger grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {data.kpis.map((kpi) => {
          const body = (
            <>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{kpi.label}</p>
              <p className="kpi-value mt-1 text-[1.7rem] leading-none font-semibold tracking-tight"><AnimatedValue value={kpi.value} money={kpi.money} /></p>
              <p className="mt-1.5 text-xs text-muted-foreground">{kpi.hint}</p>
              {typeof kpi.previous === "number" && (
                <p className="mt-1 text-xs text-muted-foreground">Periudha e mëparshme: {kpi.money ? formatMoney(kpi.previous) : kpi.previous}</p>
              )}
            </>
          );
          return kpi.href ? (
            <Link key={kpi.key} href={kpi.href} className="surface-card block p-3">{body}</Link>
          ) : (
            <div key={kpi.key} className="surface-card p-3">{body}</div>
          );
        })}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="surface-card p-3">
          <h2 className="section-title">Axhenda e sotme</h2>
          <div className="mt-2 space-y-1">
            {data.agenda.length === 0 && <p className="text-sm text-muted-foreground">Nuk ka takime për sot.</p>}
            {data.agenda.map((item) => (
              <Link key={item.id} href={item.href} className="flex items-start justify-between gap-3 rounded-lg px-1 py-1.5 hover:bg-muted">
                <span>
                  <span className="block text-sm font-medium">{item.title}</span>
                  <span className="text-xs text-muted-foreground">{item.detail}</span>
                </span>
                <span className="kpi-value text-sm">{item.time}</span>
              </Link>
            ))}
          </div>
        </section>
        <section className="surface-card p-3">
          <h2 className="section-title">Aktiviteti i fundit</h2>
          <div className="mt-2 space-y-1.5">
            {data.activity.length === 0 && <p className="text-sm text-muted-foreground">Nuk ka veprime të regjistruara në këtë periudhë.</p>}
            {data.activity.map((item) => (
              <div key={item.id} className="border-l-2 border-primary/30 pl-3">
                <p className="text-sm font-medium">{item.title}</p>
                <p className="text-xs text-muted-foreground">{item.detail} · {item.at}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
      {data.drafts.length > 0 && (
        <section className="surface-card p-3">
          <h2 className="section-title">Vizitat në përgatitje</h2>
          <div className="mt-2 grid gap-2 md:grid-cols-2">
            {data.drafts.map((item) => (
              <Link key={item.id} href={item.href} className="rounded-lg border px-3 py-2">
                <p className="text-sm font-medium">{item.title}</p>
                <p className="text-xs text-muted-foreground">{item.detail}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        {data.visibleCharts.includes("visitsByMonth") && <ChartCard title="Vizitat sipas muajit" rows={data.charts.visitsByMonth} />}
        {data.visibleCharts.includes("revenueByService") && <ChartCard title="Të ardhurat sipas shërbimit" rows={data.charts.revenueByService} money />}
        {data.visibleCharts.includes("species") && <ChartCard title="Shpërndarja sipas llojit" rows={data.charts.species} />}
        {data.visibleCharts.includes("vetLoad") && <ChartCard title="Ngarkesa e veterinerëve" rows={data.charts.vetLoad} />}
        {data.visibleCharts.includes("services") && <ChartCard title="Shërbimet më të kërkuara" rows={data.charts.services} />}
        {data.visibleCharts.includes("branches") && <ChartCard title="Performanca sipas degëve" rows={data.charts.branches} />}
      </div>
      {data.visibleCharts.includes("comparison") && (
        <section className="surface-card p-3">
          <h2 className="section-title">Krahasimi me periudhën e mëparshme</h2>
          <CompareChart data={data.charts.comparison} />
        </section>
      )}
    </div>
  );
}

function ChartCard({ title, rows, money }: { title: string; rows: { label: string; value: number }[]; money?: boolean }) {
  return (
    <section className="surface-card p-3">
      <h2 className="section-title">{title}</h2>
      <div className="mt-2">
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">Nuk ka të dhëna për këtë periudhë.</p> : <BarListChart data={rows} money={money} />}
      </div>
    </section>
  );
}
