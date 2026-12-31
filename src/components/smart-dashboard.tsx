"use client";

import { useEffect, useState } from "react";
import { formatMoney } from "@/lib/format";
import { BarListChart, CompareChart } from "@/components/dashboard-charts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type DashboardPayload = {
  kpis: { key: string; label: string; value: number; hint: string; money?: boolean; previous?: number }[];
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

export function SmartDashboard({ initial }: { initial: DashboardPayload }) {
  const [data, setData] = useState(initial);

  useEffect(() => {
    const timer = window.setInterval(async () => {
      const response = await fetch("/api/dashboard");
      if (!response.ok) return;
      setData(await response.json());
    }, 20000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">Përditësuar nga databaza · {new Date(data.generatedAt).toLocaleTimeString("sq-AL", { hour: "2-digit", minute: "2-digit", hour12: false })}</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {data.kpis.map((kpi) => (
          <Card key={kpi.key} className="border-0 shadow-sm">
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">{kpi.label}</CardTitle></CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tracking-tight">{kpi.money ? formatMoney(kpi.value) : kpi.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{kpi.hint}</p>
              {typeof kpi.previous === "number" && (
                <p className="mt-1 text-xs text-muted-foreground">Periudha e mëparshme: {kpi.money ? formatMoney(kpi.previous) : kpi.previous}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        {data.visibleCharts.includes("visitsByMonth") && <ChartCard title="Vizitat sipas muajit" rows={data.charts.visitsByMonth} />}
        {data.visibleCharts.includes("revenueByService") && <ChartCard title="Të ardhurat sipas shërbimit" rows={data.charts.revenueByService} money />}
        {data.visibleCharts.includes("species") && <ChartCard title="Shpërndarja sipas llojit" rows={data.charts.species} />}
        {data.visibleCharts.includes("vetLoad") && <ChartCard title="Ngarkesa e veterinerëve" rows={data.charts.vetLoad} />}
        {data.visibleCharts.includes("services") && <ChartCard title="Shërbimet më të kërkuara" rows={data.charts.services} />}
        {data.visibleCharts.includes("branches") && <ChartCard title="Performanca sipas degëve" rows={data.charts.branches} />}
      </div>
      {data.visibleCharts.includes("comparison") && (
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Krahasimi me periudhën e mëparshme</CardTitle></CardHeader>
          <CardContent><CompareChart data={data.charts.comparison} /></CardContent>
        </Card>
      )}
    </div>
  );
}

function ChartCard({ title, rows, money }: { title: string; rows: { label: string; value: number }[]; money?: boolean }) {
  return (
    <Card className="border-0 shadow-sm">
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">Nuk ka të dhëna për këtë periudhë.</p> : <BarListChart data={rows} money={money} />}
      </CardContent>
    </Card>
  );
}
