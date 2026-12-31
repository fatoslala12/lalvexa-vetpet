import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";

async function Documents() {
  const user = await requireUser();
  if (!user.clinicId || !user.clientId) return null;
  const documents = await prisma.clinicalDocument.findMany({
    where: {
      clinicId: user.clinicId,
      deletedAt: null,
      OR: [{ clientId: user.clientId }, { patient: { clientId: user.clientId } }],
    },
    include: { patient: true },
    orderBy: { createdAt: "desc" },
  });
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">Dokumentet</h1>
      {documents.length === 0 && <p className="text-sm text-[#5d6b64]">Nuk ka dokumente.</p>}
      {documents.map((document) => (
        <a key={document.id} href={`/api/documents/${document.id}`} className="block rounded-[28px] bg-white p-4 shadow-sm">
          <p className="font-medium">{document.title}</p>
          <p className="text-sm text-[#5d6b64]">{document.patient?.name ?? "Pronari"} · {formatDate(document.createdAt)}</p>
        </a>
      ))}
    </div>
  );
}

export default function DocumentsPage() {
  return <Suspense fallback={<Skeleton className="h-64 w-full" />}><Documents /></Suspense>;
}
