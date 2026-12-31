import Link from "next/link";
import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { getDashboardData } from "@/lib/queries";
import { formatMoney, formatTime } from "@/lib/format";
import { speciesLabel } from "@/lib/labels";
import { AnimatedNumber } from "@/components/animated-number";
import { RevenueChart, VisitsChart } from "@/components/dashboard-charts";
import { PetPortrait } from "@/components/pet-portrait";
import { AppointmentBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function DashboardBody() {
  const user = await requireAccess("appointments", "VIEW");
  if (!user) return <Denied />;
  const data = await getDashboardData(user.clinicId);

  const kpis = [
    { label: "Takime sot", value: data.appointmentsToday.length, hint: `${data.waitingToday} në pritje` },
    { label: "Vizita të mbyllura", value: data.completedToday, hint: "Sot" },
    { label: "Pacientë aktivë", value: data.patientsTotal, hint: `${data.hospitalized} të shtruar` },
    { label: "Të arkëtuara sot", value: data.paidToday, hint: "ALL", money: true },
    { label: "Për t'u arkëtuar", value: data.outstanding, hint: "Fatura të hapura", money: true },
    { label: "Vaksina 14 ditë", value: data.upcomingVaccines, hint: "Të planifikuara" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">{user.clinicName} · {user.clinicCity}</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          Mirëdita, {user.fullName.replace(/^Dr\.\s*/, "").split(" ")[0]}
        </h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="lift-card border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{kpi.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tracking-tight">
                {kpi.money ? formatMoney(kpi.value) : <AnimatedNumber value={kpi.value} />}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{kpi.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.8fr]">
        <Card className="border-0 shadow-sm">
          <CardHeader>
            <CardTitle>Të ardhurat e 14 ditëve</CardTitle>
          </CardHeader>
          <CardContent>
            <RevenueChart data={data.revenueSeries} />
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardHeader>
            <CardTitle>Vizitat</CardTitle>
          </CardHeader>
          <CardContent>
            <VisitsChart data={data.visitSeries} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="border-0 shadow-sm">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Axhenda e sotme</CardTitle>
            <Link href="/takimet" className="text-sm text-primary">Shiko të gjitha</Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.appointmentsToday.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">Nuk ka takime për këtë ditë.</p>
            )}
            {data.appointmentsToday.map((appointment) => (
              <Link
                key={appointment.id}
                href={`/pacientet/${appointment.patientId}`}
                className="flex items-center gap-3 rounded-2xl bg-muted/50 px-3 py-2"
              >
                <PetPortrait
                  name={appointment.patient.name}
                  species={appointment.patient.species}
                  hue={appointment.patient.portraitHue}
                  size={44}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {formatTime(appointment.startsAt)} · {appointment.patient.name}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {appointment.reason} · {appointment.patient.client.fullName}
                  </p>
                </div>
                <AppointmentBadge status={appointment.status} />
              </Link>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border-0 shadow-sm">
            <CardHeader>
              <CardTitle>Pacientët e fundit</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.recentPatients.map((patient) => (
                <Link key={patient.id} href={`/pacientet/${patient.id}`} className="flex items-center gap-3">
                  <PetPortrait name={patient.name} species={patient.species} hue={patient.portraitHue} size={42} />
                  <div>
                    <p className="text-sm font-medium">{patient.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {speciesLabel[patient.species]} · {patient.client.fullName}
                    </p>
                  </div>
                </Link>
              ))}
            </CardContent>
          </Card>
          <Card className="border-0 shadow-sm">
            <CardHeader>
              <CardTitle>Sipas llojit</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.species.map((row) => (
                <div key={row.species} className="flex items-center justify-between text-sm">
                  <span>{speciesLabel[row.species]}</span>
                  <span className="font-medium">{row.count}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[70vh] w-full" />}>
      <DashboardBody />
    </Suspense>
  );
}
