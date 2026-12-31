import { Suspense } from "react";
import { requireAccess, userCan } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { buildClinicReport } from "@/lib/clinic-reports";
import { addDays, formatDate, formatMoney, startOfTiraneDay, startOfTiraneYmd, tiraneYmd } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function ReportsBody({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; branchId?: string; species?: string; vetId?: string; period?: string }>;
}) {
  const user = await requireAccess("reports", "VIEW");
  if (!user) return <Denied />;
  const params = await searchParams;
  const todayStart = startOfTiraneDay();
  const today = tiraneYmd(todayStart);
  const period = params.period === "javor" ? 7 : params.period === "tremujor" ? 90 : params.period === "mujor" ? 30 : null;
  const customFrom = params.from && /^\d{4}-\d{2}-\d{2}$/.test(params.from) ? params.from : null;
  const customTo = params.to && /^\d{4}-\d{2}-\d{2}$/.test(params.to) ? params.to : null;
  const fromYmd = period ? tiraneYmd(addDays(todayStart, -period)) : customFrom ?? tiraneYmd(addDays(todayStart, -30));
  const toYmd = period ? today : customTo ?? today;
  const from = startOfTiraneYmd(fromYmd);
  const to = new Date(startOfTiraneYmd(toYmd).getTime() + 86400000);

  const [report, branches, vets] = await Promise.all([
    buildClinicReport(user.clinicId, {
      from,
      to,
      branchId: params.branchId || undefined,
      species: params.species || undefined,
      vetId: params.vetId || undefined,
    }),
    prisma.branch.findMany({ where: { clinicId: user.clinicId, active: true }, orderBy: { name: "asc" } }),
    prisma.user.findMany({ where: { clinicId: user.clinicId, role: { in: ["VET", "CLINIC_ADMIN", "CLINIC_DIRECTOR"] } }, orderBy: { fullName: "asc" } }),
  ]);

  const query = new URLSearchParams({
    from: fromYmd,
    to: toYmd,
    ...(params.branchId ? { branchId: params.branchId } : {}),
    ...(params.species ? { species: params.species } : {}),
    ...(params.vetId ? { vetId: params.vetId } : {}),
  }).toString();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Raportet</h1>
        <p className="text-sm text-muted-foreground">Raporte periodike javore, mujore dhe tremujore, me filtra dhe krahasim me periudhën e mëparshme. Shifrat vijnë nga databaza.</p>
      </div>
      <form className="grid gap-2 rounded-2xl border bg-card p-4 md:grid-cols-3">
        <input type="date" name="from" defaultValue={fromYmd} className="h-9 rounded-lg border px-3 text-sm" />
        <input type="date" name="to" defaultValue={toYmd} className="h-9 rounded-lg border px-3 text-sm" />
        <select name="period" defaultValue={params.period ?? ""} className="h-9 rounded-lg border px-3 text-sm">
          <option value="">Interval i zgjedhur</option>
          <option value="javor">Javor</option>
          <option value="mujor">Mujor</option>
          <option value="tremujor">Tremujor</option>
        </select>
        <select name="branchId" defaultValue={params.branchId ?? ""} className="h-9 rounded-lg border px-3 text-sm">
          <option value="">Të gjitha degët</option>
          {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
        </select>
        <select name="vetId" defaultValue={params.vetId ?? ""} className="h-9 rounded-lg border px-3 text-sm">
          <option value="">Të gjithë veterinerët</option>
          {vets.map((vet) => <option key={vet.id} value={vet.id}>{vet.fullName}</option>)}
        </select>
        <select name="species" defaultValue={params.species ?? ""} className="h-9 rounded-lg border px-3 text-sm">
          <option value="">Të gjitha llojet</option>
          <option value="DOG">Qen</option>
          <option value="CAT">Mace</option>
          <option value="BIRD">Zog</option>
          <option value="RABBIT">Lepur</option>
          <option value="HORSE">Kalë</option>
          <option value="EXOTIC">Ekzotike</option>
        </select>
        <button className="h-9 rounded-lg bg-primary px-3 text-sm text-primary-foreground">Filtro</button>
        <p className="text-sm text-muted-foreground md:col-span-3">Periudha: {formatDate(from)} – {formatDate(new Date(to.getTime() - 1))}</p>
      </form>
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-0 shadow-sm"><CardHeader><CardTitle className="text-sm text-muted-foreground">Vizita</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{report.summary.visits}<p className="text-xs font-normal text-muted-foreground">E mëparshme: {report.summary.previousVisits}</p></CardContent></Card>
        <Card className="border-0 shadow-sm"><CardHeader><CardTitle className="text-sm text-muted-foreground">Të ardhura</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{formatMoney(report.summary.revenue)}<p className="text-xs font-normal text-muted-foreground">E mëparshme: {formatMoney(report.summary.previousRevenue)}</p></CardContent></Card>
        <Card className="border-0 shadow-sm"><CardHeader><CardTitle className="text-sm text-muted-foreground">Detyrime</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{formatMoney(report.summary.unpaid)}</CardContent></Card>
      </div>
      {userCan(user, "reports", "EXPORT") && (
        <div className="flex flex-wrap gap-3 text-sm">
          <a className="text-primary" href={`/api/reports/export?${query}&format=csv`}>CSV</a>
          <a className="text-primary" href={`/api/reports/export?${query}&format=xlsx`}>Excel</a>
          <a className="text-primary" href={`/api/reports/export?${query}&format=pdf`}>PDF</a>
        </div>
      )}
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Rreshtat e raportit</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          {report.rows.length === 0 && <p className="text-muted-foreground">Nuk ka të dhëna për këta filtra.</p>}
          {report.rows.slice(0, 30).map((row, index) => <p key={`${row.kind}-${index}`}>{row.kind} · {row.subject} · {row.detail}</p>)}
        </CardContent>
      </Card>
    </div>
  );
}

export default function ReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; branchId?: string; species?: string; vetId?: string; period?: string }> }) {
  return <Suspense fallback={<Skeleton className="h-80 w-full" />}><ReportsBody searchParams={searchParams} /></Suspense>;
}
