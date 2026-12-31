import { notFound } from "next/navigation";
import { Suspense } from "react";
import { clinicBySlug } from "@/lib/booking";
import { BrandMark } from "@/components/brand-mark";
import { PublicBookingForm } from "@/components/public-booking-form";
import { Skeleton } from "@/components/ui/skeleton";

function hoursText(value: unknown) {
  if (value && typeof value === "object" && "text" in value) return String((value as { text?: string }).text ?? "");
  return "";
}

async function BookingBody({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const clinic = await clinicBySlug(slug);
  if (!clinic || !clinic.bookingEnabled) notFound();

  return (
    <main className="min-h-screen bg-[#f7f1e8] px-4 py-8 text-[#24352f]">
      <div className="mx-auto max-w-lg space-y-4">
        <BrandMark />
        <div className="rounded-[28px] bg-white p-4 shadow-sm">
          <p className="text-xs uppercase tracking-[0.16em] text-[#8a5a3b]">Rezervim online</p>
          <h1 className="mt-1 text-2xl font-semibold">{clinic.name}</h1>
          <p className="text-sm text-[#5d6b64]">{clinic.address}, {clinic.city}</p>
          <p className="text-sm">{clinic.phone}</p>
          {hoursText(clinic.workingHours) && <p className="mt-2 text-sm">Orari: {hoursText(clinic.workingHours)}</p>}
        </div>
        <section className="rounded-[28px] bg-white p-4 shadow-sm">
          <h2 className="font-semibold">Degët</h2>
          {clinic.branches.map((branch) => (
            <p key={branch.id} className="mt-2 text-sm">{branch.name} · {branch.address}{branch.phone ? ` · ${branch.phone}` : ""}</p>
          ))}
        </section>
        <section className="rounded-[28px] bg-white p-4 shadow-sm">
          <h2 className="font-semibold">Shërbimet</h2>
          {clinic.services.map((service) => (
            <p key={service.id} className="mt-2 text-sm">{service.name} · {service.durationMin} min</p>
          ))}
        </section>
        <PublicBookingForm
          slug={clinic.slug}
          autoConfirm={clinic.bookingAutoConfirm}
          branches={clinic.branches.map((branch) => ({ id: branch.id, name: branch.name }))}
          services={clinic.services.map((service) => ({ id: service.id, name: service.name }))}
        />
      </div>
    </main>
  );
}

export default function PublicBookingPage({ params }: { params: Promise<{ slug: string }> }) {
  return <Suspense fallback={<Skeleton className="m-6 h-80" />}><BookingBody params={params} /></Suspense>;
}
