import { Suspense } from "react";
import { requireClinicUser, userCan } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { AssistantForm } from "@/components/assistant-form";
import { Skeleton } from "@/components/ui/skeleton";

async function AssistantBody() {
  const user = await requireClinicUser();
  if (!userCan(user, "patients", "VIEW") && !userCan(user, "clinical_records", "VIEW")) return <Denied />;
  const canClinical = userCan(user, "clinical_records", "VIEW");
  const [clinic, patients] = await Promise.all([
    prisma.clinic.findUnique({ where: { id: user.clinicId } }),
    prisma.patient.findMany({
      where: { clinicId: user.clinicId, status: { not: "DECEASED" } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: 80,
    }),
  ]);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Asistenti</h1>
        <p className="text-sm text-muted-foreground">Rezultatet janë sugjerime dhe kontrollohen nga veterineri. Asistenti nuk finalizon diagnoza, receta, doza apo vendime klinike.</p>
      </div>
      <AssistantForm
        patients={patients}
        canClinical={canClinical}
        aiEnabled={Boolean(clinic?.aiEnabled)}
        providerConfigured={Boolean(process.env.AI_API_URL && process.env.AI_API_KEY)}
      />
    </div>
  );
}

export default function AssistantPage() {
  return <Suspense fallback={<Skeleton className="h-80 w-full" />}><AssistantBody /></Suspense>;
}
