import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

async function LegacyRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/portali/kafshet/${id}`);
  return null;
}

export default function LegacyPortalPatient({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-40 w-full" />}>
      <LegacyRedirect params={params} />
    </Suspense>
  );
}
