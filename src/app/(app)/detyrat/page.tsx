import { Suspense } from "react";
import { requireAccess } from "@/lib/auth";
import { Denied } from "@/components/denied";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { TaskBoard } from "@/components/task-board";
import { Skeleton } from "@/components/ui/skeleton";

async function TasksBody() {
  const user = await requireAccess("tasks", "VIEW");
  if (!user) return <Denied />;
  const [tasks, staff] = await Promise.all([
    prisma.staffTask.findMany({
      where: { clinicId: user.clinicId },
      include: {
        assignee: { select: { fullName: true } },
        comments: { include: { author: { select: { fullName: true } } }, orderBy: { createdAt: "asc" } },
        events: { orderBy: { createdAt: "asc" } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.user.findMany({
      where: { clinicId: user.clinicId, active: true, role: { not: "PET_OWNER" } },
      select: { id: true, fullName: true },
      orderBy: { fullName: "asc" },
    }),
  ]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Detyrat</h1>
        <p className="text-sm text-muted-foreground">Detyra individuale dhe ekipi, me afate, prioritete, komente dhe historik.</p>
      </div>
      <TaskBoard
        staff={staff.map((person) => ({ id: person.id, name: person.fullName }))}
        tasks={tasks.map((task) => ({
          id: task.id,
          title: task.title,
          description: task.description,
          status: task.status,
          priority: task.priority,
          dueAt: task.dueAt ? formatDateTime(task.dueAt) : null,
          team: task.team,
          assigneeName: task.assignee?.fullName ?? null,
          comments: task.comments.map((comment) => ({ id: comment.id, body: comment.body, author: comment.author.fullName })),
          events: task.events.map((event) => ({ id: event.id, detail: event.detail, createdAt: event.createdAt.toISOString() })),
        }))}
      />
    </div>
  );
}

export default function TasksPage() {
  return <Suspense fallback={<Skeleton className="h-80 w-full" />}><TasksBody /></Suspense>;
}
