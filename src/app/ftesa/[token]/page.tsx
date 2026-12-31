import { Suspense } from "react";
import { hashOpaqueToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { BrandMark } from "@/components/brand-mark";
import { InviteForm } from "@/components/invite-form";
import { Skeleton } from "@/components/ui/skeleton";

async function InviteBody({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await prisma.ownerInvite.findFirst({
    where: { tokenHash: hashOpaqueToken(token), acceptedAt: null, expiresAt: { gt: new Date() } },
    include: { client: true, clinic: true },
  });
  const valid = Boolean(invite);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f1e8] px-4">
      <div className="w-full max-w-md space-y-4 rounded-[28px] bg-white p-5 shadow-sm">
        <BrandMark />
        <h1 className="text-2xl font-semibold">Ftesë për portalin</h1>
        {!valid || !invite ? (
          <p className="text-sm text-[#5d6b64]">Kjo ftesë nuk është e vlefshme ose ka skaduar.</p>
        ) : (
          <>
            <p className="text-sm text-[#5d6b64]">{invite.clinic.name} të fton, {invite.client.firstName || invite.client.fullName}, të hapësh portalin e kafshëve.</p>
            <InviteForm token={token} />
          </>
        )}
      </div>
    </main>
  );
}

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  return <Suspense fallback={<Skeleton className="m-6 h-64" />}><InviteBody params={params} /></Suspense>;
}
