import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { speciesLabel } from "@/lib/labels";
import { PetPortrait } from "@/components/pet-portrait";
import { ensureOwnerReminders } from "@/lib/owner-reminders";
import { Skeleton } from "@/components/ui/skeleton";

async function PortalHome() {
  const user = await requireUser();
  if (user.role !== "PET_OWNER" || !user.clinicId || !user.clientId) return null;
  await ensureOwnerReminders({ ...user, clinicId: user.clinicId, clientId: user.clientId });

  const [patients, appointment, notifications] = await Promise.all([
    prisma.patient.findMany({
      where: { clinicId: user.clinicId, clientId: user.clientId },
      orderBy: { name: "asc" },
    }),
    prisma.appointment.findFirst({
      where: {
        clinicId: user.clinicId,
        patient: { clientId: user.clientId },
        startsAt: { gte: new Date() },
        status: { in: ["SCHEDULED", "CONFIRMED"] },
      },
      include: { patient: true },
      orderBy: { startsAt: "asc" },
    }),
    prisma.notification.findMany({
      where: { clinicId: user.clinicId, userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
  ]);

  const featured = patients[0];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Mirë se erdhe</h1>
        <p className="text-sm text-[#5d6b64]">{user.fullName}</p>
      </div>

      {featured && (
        <Link href={`/portali/kafshet/${featured.id}`} className="block overflow-hidden rounded-[28px] bg-white shadow-sm">
          <div className="flex h-48 items-center justify-center bg-[#f3e6d4]">
            {featured.photoPath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/patients/${featured.id}/photo`} alt={featured.name} className="h-full w-full object-cover" />
            ) : (
              <PetPortrait name={featured.name} species={featured.species} hue={featured.portraitHue} size={120} />
            )}
          </div>
          <div className="px-4 py-3">
            <p className="text-xl font-semibold">{featured.name}</p>
            <p className="text-sm text-[#5d6b64]">{featured.breed} · {speciesLabel[featured.species]}</p>
          </div>
        </Link>
      )}

      {appointment && (
        <div className="rounded-3xl bg-[#e5f6df] px-4 py-3">
          <p className="text-sm font-medium text-[#1f6b5c]">Takimi i radhës</p>
          <p className="text-sm">{appointment.patient.name} · {formatDateTime(appointment.startsAt)}</p>
        </div>
      )}

      <Link href="/portali/takimet" className="flex h-12 items-center justify-center rounded-2xl bg-[#1f6b5c] text-sm font-semibold text-white">
        Rezervo një vizitë
      </Link>

      {patients.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {patients.map((patient) => (
            <Link key={patient.id} href={`/portali/kafshet/${patient.id}`} className="rounded-full bg-white px-3 py-2 text-sm shadow-sm">
              {patient.name}
            </Link>
          ))}
        </div>
      )}

      <section className="rounded-[28px] bg-white p-4 shadow-sm">
        <h2 className="mb-2 font-semibold">Kujtesat</h2>
        {notifications.length === 0 && <p className="text-sm text-[#5d6b64]">Nuk ka kujtesa të reja.</p>}
        {notifications.map((item) => (
          <p key={item.id} className="border-t border-[#f0e6d8] py-2 text-sm first:border-0">{item.title}: {item.body}</p>
        ))}
      </section>
    </div>
  );
}

export default function PortalPage() {
  return (
    <Suspense fallback={<Skeleton className="h-80 w-full" />}>
      <PortalHome />
    </Suspense>
  );
}
