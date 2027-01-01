"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Banknote,
  CalendarDays,
  ClipboardList,
  FlaskConical,
  Package,
  PawPrint,
  Receipt,
  Syringe,
  Users,
  Wallet,
} from "lucide-react";
import { formatMoney } from "@/lib/format";
import { AnimatedValue } from "@/components/animated-value";
import { BarListChart, CompareChart } from "@/components/dashboard-charts";

const kpiIcon = {
  visits: Activity,
  animals: PawPrint,
  owners: Users,
  revenue: Banknote,
  payments: Wallet,
  unpaid: Receipt,
  openInvoices: Receipt,
  expenses: Wallet,
  cash: Banknote,
  vaccines: Syringe,
  expiry: Package,
  expired: Package,
  products: Package,
  lowStock: Package,
  movements: Package,
  orders: ClipboardList,
  upcoming: CalendarDays,
  waiting: Users,
  drafts: ClipboardList,
  labs: FlaskConical,
  tasks: ClipboardList,
  capacity: Activity,
  cancelled: CalendarDays,
} as const;

const actionLabel: Record<string, string> = {
  LOGIN: "Hyrje në sistem",
  LOGIN_FAILED: "Hyrje e dështuar",
  LOGOUT: "Dalje nga sistemi",
  UPDATE: "Përditësim",
  CREATE: "Regjistrim",
  DELETE: "Fshirje",
  VIEW: "Shikim",
  EXPORT: "Eksport",
  MANAGE: "Administrim",
};

const resourceLabel: Record<string, string> = {
  sessions: "Sesionet",
  patients: "Kafshët",
  clients: "Pronarët",
  appointments: "Takimet",
  clinical_records: "Kartelat",
  invoices: "Faturat",
  payments: "Pagesat",
  pharmacy: "Farmacia",
  inventory: "Magazina",
  staff: "Stafi",
  clinic_settings: "Konfigurimet",
  tasks: "Detyrat",
  notifications: "Njoftimet",
  reports: "Raportet",
  audit: "Auditimi",
  lab: "Laboratori",
};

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
        {data.kpis.map((kpi) => <KpiCard key={kpi.key} kpi={kpi} />)}
      </div>
      <div className="grid items-start gap-3 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-3">
          <section className="surface-card p-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="section-title">Axhenda e sotme</h2>
              <Link href="/takimet" className="text-xs text-primary">Hap kalendarin</Link>
            </div>
            <div className="mt-2 space-y-1">
              {data.agenda.length === 0 && (
                <div className="rounded-xl bg-[#f4f8f8] px-3 py-4">
                  <p className="text-sm font-medium">Nuk ka takime për sot.</p>
                  <p className="mt-1 text-xs text-muted-foreground">Takimet e reja shfaqen këtu sapo regjistrohen.</p>
                </div>
              )}
              {data.agenda.map((item) => (
                <Link key={item.id} href={item.href} className="agenda-row">
                  <span>
                    <span className="block text-sm font-medium">{item.title}</span>
                    <span className="text-xs text-muted-foreground">{item.detail}</span>
                  </span>
                  <span className="agenda-time">{item.time}</span>
                </Link>
              ))}
            </div>
          </section>
          {data.drafts.length > 0 && (
            <section className="surface-card p-3">
              <h2 className="section-title">Vizitat në përgatitje</h2>
              <div className="mt-2 grid gap-2">
                {data.drafts.map((item) => (
                  <Link key={item.id} href={item.href} className="rounded-xl border px-3 py-2 transition hover:border-primary/40">
                    <p className="text-sm font-medium">{item.title}</p>
                    <p className="text-xs text-muted-foreground">{item.detail}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
        <section className="surface-card p-3">
          <h2 className="section-title">Aktiviteti i fundit</h2>
          <div className="mt-2">
            {data.activity.length === 0 && <p className="text-sm text-muted-foreground">Nuk ka veprime të regjistruara në këtë periudhë.</p>}
            {data.activity.map((item) => (
              <div key={item.id} className="activity-row">
                <span className="activity-dot" />
                <span>
                  <span className="block text-sm font-medium">{actionLabel[item.title] ?? item.title}</span>
                  <span className="text-xs text-muted-foreground">{resourceLabel[item.detail] ?? item.detail}</span>
                </span>
                <span className="text-[11px] text-muted-foreground">{item.at}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="grid gap-3 xl:grid-cols-2">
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

function KpiCard({ kpi }: { kpi: DashboardPayload["kpis"][number] }) {
  const Icon = kpiIcon[kpi.key as keyof typeof kpiIcon] ?? Activity;
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{kpi.label}</p>
        <span className="kpi-icon"><Icon className="size-4" /></span>
      </div>
      <p className="kpi-value mt-2 text-[1.7rem] leading-none font-semibold tracking-tight"><AnimatedValue value={kpi.value} money={kpi.money} /></p>
      <p className="mt-1.5 text-xs text-muted-foreground">{kpi.hint}</p>
      {typeof kpi.previous === "number" && (
        <p className="mt-1 text-xs text-muted-foreground">Më parë: {kpi.money ? formatMoney(kpi.previous) : kpi.previous}</p>
      )}
    </>
  );
  return kpi.href ? (
    <Link href={kpi.href} className="surface-card kpi-card block p-3">{body}</Link>
  ) : (
    <div className="surface-card kpi-card p-3">{body}</div>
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
