import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ProfileForm } from "@/components/portal-forms";
import { Skeleton } from "@/components/ui/skeleton";

async function Account() {
  const user = await requireUser();
  if (!user.clinicId || !user.clientId) return null;
  const client = await prisma.client.findFirst({ where: { id: user.clientId, clinicId: user.clinicId } });
  if (!client) return <p>Llogaria nuk u gjet.</p>;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Të dhënat e mia</h1>
      <ProfileForm initial={{
        firstName: client.firstName,
        lastName: client.lastName,
        phone: client.phone,
        email: client.email ?? "",
        city: client.city,
        address: client.address ?? "",
        altContactName: client.altContactName ?? "",
        altContactPhone: client.altContactPhone ?? "",
        preferEmail: client.preferEmail,
        preferSms: client.preferSms,
        preferCall: client.preferCall,
      }} />
      <Link href="/cilesimet-llogarise" className="block text-sm text-[#1f6b5c]">Sesionet dhe 2FA</Link>
      <div className="flex gap-3 text-sm">
        <Link href="/portali/vaksinat" className="text-[#1f6b5c]">Vaksinat</Link>
        <Link href="/portali/recetat" className="text-[#1f6b5c]">Recetat</Link>
        <Link href="/portali/dokumentet" className="text-[#1f6b5c]">Dokumentet</Link>
        <Link href="/portali/faturat" className="text-[#1f6b5c]">Faturat</Link>
      </div>
    </div>
  );
}

export default function AccountPage() {
  return <Suspense fallback={<Skeleton className="h-80 w-full" />}><Account /></Suspense>;
}
