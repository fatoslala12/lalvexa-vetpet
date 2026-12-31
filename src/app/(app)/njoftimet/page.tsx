import { Suspense } from "react";
import Link from "next/link";
import { requireClinicUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { NotificationActions } from "@/components/notification-center";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const priorityLabel = {
  LOW: "E ulët",
  NORMAL: "Normale",
  HIGH: "E lartë",
  URGENT: "Urgjente",
} as const;

const categories = ["Përgjithshme", "Klinike", "Financa", "Magazinë", "Takime"];

async function NotificationsBody({
  searchParams,
}: {
  searchParams: Promise<{ read?: string; priority?: string; category?: string }>;
}) {
  const user = await requireClinicUser();
  const params = await searchParams;
  const priority = params.priority && params.priority in priorityLabel ? params.priority as keyof typeof priorityLabel : undefined;
  const notifications = await prisma.notification.findMany({
    where: {
      clinicId: user.clinicId,
      OR: [{ userId: null }, { userId: user.id }],
      ...(params.read === "unread" ? { readAt: null } : {}),
      ...(params.read === "read" ? { readAt: { not: null } } : {}),
      ...(priority ? { priority } : {}),
      ...(params.category ? { category: params.category } : {}),
    },
    orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    take: 80,
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Qendra e njoftimeve</h1>
        <p className="text-sm text-muted-foreground">Njoftime të lexuara dhe të palexuara, me prioritet dhe lidhje te rekordi.</p>
      </div>
      <div className="flex flex-wrap gap-2 text-sm">
        <Link href="/njoftimet" className="rounded-full border px-3 py-1">Të gjitha</Link>
        <Link href="/njoftimet?read=unread" className="rounded-full border px-3 py-1">Të palexuara</Link>
        <Link href="/njoftimet?read=read" className="rounded-full border px-3 py-1">Të lexuara</Link>
        <Link href="/njoftimet?priority=URGENT" className="rounded-full border px-3 py-1">Urgjente</Link>
        <Link href="/njoftimet?priority=HIGH" className="rounded-full border px-3 py-1">Të larta</Link>
        {categories.map((category) => (
          <Link key={category} href={`/njoftimet?category=${encodeURIComponent(category)}`} className="rounded-full border px-3 py-1">{category}</Link>
        ))}
      </div>
      <NotificationActions />
      <div className="space-y-2">
        {notifications.length === 0 && <p className="text-sm text-muted-foreground">Nuk ka njoftime për këtë filtër.</p>}
        {notifications.map((item) => (
          <Card key={item.id} className="border-0 shadow-sm">
            <CardContent className="flex flex-col gap-2 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium">{item.title}</p>
                <p className="text-sm text-muted-foreground">{item.body}</p>
                <p className="text-xs text-muted-foreground">{item.category} · {priorityLabel[item.priority]} · {item.readAt ? "E lexuar" : "E palexuar"} · {formatDateTime(item.createdAt)}</p>
              </div>
              <div className="flex gap-2">
                {item.href && <Link href={item.href} className="text-sm text-primary">Hap rekordin</Link>}
                {!item.readAt && <NotificationActions id={item.id} />}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function NotificationsPage({ searchParams }: { searchParams: Promise<{ read?: string; priority?: string; category?: string }> }) {
  return <Suspense fallback={<Skeleton className="h-80 w-full" />}><NotificationsBody searchParams={searchParams} /></Suspense>;
}
