import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { MessageForm } from "@/components/portal-forms";
import { Skeleton } from "@/components/ui/skeleton";

async function Messages() {
  const user = await requireUser();
  if (!user.clinicId || !user.clientId) return null;
  const messages = await prisma.ownerMessage.findMany({
    where: { clinicId: user.clinicId, clientId: user.clientId },
    orderBy: { createdAt: "asc" },
    take: 80,
  });
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">Mesazhet</h1>
      <div className="space-y-2">
        {messages.length === 0 && <p className="text-sm text-[#5d6b64]">Nuk ka mesazhe ende.</p>}
        {messages.map((message) => (
          <div key={message.id} className={`rounded-3xl px-4 py-3 text-sm ${message.fromOwner ? "ml-8 bg-[#1f6b5c] text-white" : "mr-8 bg-white shadow-sm"}`}>
            <p>{message.body}</p>
            <p className={`mt-1 text-xs ${message.fromOwner ? "text-white/70" : "text-[#5d6b64]"}`}>{formatDateTime(message.createdAt)}</p>
          </div>
        ))}
      </div>
      <MessageForm />
    </div>
  );
}

export default function MessagesPage() {
  return <Suspense fallback={<Skeleton className="h-64 w-full" />}><Messages /></Suspense>;
}
