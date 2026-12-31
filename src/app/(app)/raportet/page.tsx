import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { getDashboardData } from "@/lib/queries";
import { formatMoney } from "@/lib/format";
import { RevenueChart, VisitsChart } from "@/components/dashboard-charts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function ReportsBody() {
  const user = await requireAccess("reports", "VIEW");
  if (!user) return <Denied />;
  const data = await getDashboardData(user.clinicId);
  const revenue = data.revenueSeries.reduce((sum, row) => sum + row.value, 0);
  const visits = data.visitSeries.reduce((sum, row) => sum + row.value, 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Raportet</h1>
        <p className="text-sm text-muted-foreground">Përmbledhje e 14 ditëve të fundit për {user.clinicName}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle className="text-sm text-muted-foreground">Të ardhura të arkëtuara</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{formatMoney(revenue)}</CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle className="text-sm text-muted-foreground">Vizita</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{visits}</CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle className="text-sm text-muted-foreground">Për t&apos;u arkëtuar</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{formatMoney(data.outstanding)}</CardContent>
        </Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Të ardhurat</CardTitle></CardHeader>
          <CardContent><RevenueChart data={data.revenueSeries} /></CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Vizitat ditore</CardTitle></CardHeader>
          <CardContent><VisitsChart data={data.visitSeries} /></CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ReportsBody />
    </Suspense>
  );
}
