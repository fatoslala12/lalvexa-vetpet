"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlbanianDateTimeField } from "@/components/albanian-date-field";

type Task = {
  id: string;
  title: string;
  description: string;
  status: "TODO" | "IN_PROGRESS" | "DONE" | "CANCELLED";
  priority: string;
  dueAt: string | null;
  team: boolean;
  assigneeName: string | null;
  comments: { id: string; body: string; author: string }[];
  events: { id: string; detail: string; createdAt: string }[];
};

const priorityLabel: Record<string, string> = {
  LOW: "E ulët",
  NORMAL: "Normale",
  HIGH: "E lartë",
  URGENT: "Urgjente",
};

const columns = [
  ["TODO", "Për t'u bërë"],
  ["IN_PROGRESS", "Në punë"],
  ["DONE", "E kryer"],
  ["CANCELLED", "E anuluar"],
] as const;

export function TaskBoard({ tasks, staff }: { tasks: Task[]; staff: { id: string; name: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.get("title"),
        description: form.get("description"),
        priority: form.get("priority"),
        dueAt: form.get("dueAt") ? new Date(String(form.get("dueAt"))).toISOString() : undefined,
        assigneeId: form.get("assigneeId") || undefined,
        team: form.get("team") === "on",
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return toast.error(data.error ?? "Detyra nuk u krijua.");
    toast.success("Detyra u krijua.");
    router.refresh();
  }

  async function update(id: string, body: unknown) {
    const response = await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return toast.error(data.error ?? "Detyra nuk u përditësua.");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <form onSubmit={create} className="grid gap-2 rounded-2xl border bg-card p-4 md:grid-cols-3">
        <Input name="title" required placeholder="Titulli i detyrës" />
        <Input name="description" placeholder="Përshkrimi" />
        <AlbanianDateTimeField name="dueAt" />
        <select name="priority" className="h-9 rounded-lg border bg-background px-3 text-sm" defaultValue="NORMAL">
          <option value="LOW">E ulët</option>
          <option value="NORMAL">Normale</option>
          <option value="HIGH">E lartë</option>
          <option value="URGENT">Urgjente</option>
        </select>
        <select name="assigneeId" className="h-9 rounded-lg border bg-background px-3 text-sm">
          <option value="">Unë</option>
          {staff.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="team" /> Detyrë ekipi</label>
        <Button type="submit">Shto detyrën</Button>
      </form>
      <div className="grid gap-3 xl:grid-cols-4">
        {columns.map(([status, label]) => (
          <section key={status} className="rounded-2xl bg-muted/40 p-3">
            <h2 className="mb-2 text-sm font-medium">{label}</h2>
            <div className="space-y-2">
              {tasks.filter((task) => task.status === status).map((task) => (
                <article key={task.id} className="rounded-2xl bg-card p-3 shadow-sm">
                  <button type="button" className="text-left text-sm font-medium" onClick={() => setOpen(open === task.id ? null : task.id)}>{task.title}</button>
                  <p className="text-xs text-muted-foreground">{task.team ? "Ekipi" : task.assigneeName ?? "Pa caktim"} · {priorityLabel[task.priority] ?? task.priority}</p>
                  {task.dueAt && <p className="text-xs text-muted-foreground">Afati: {task.dueAt}</p>}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {columns.filter(([next]) => next !== task.status).map(([next, nextLabel]) => (
                      <Button key={next} type="button" size="xs" variant="outline" onClick={() => update(task.id, { status: next })}>{nextLabel}</Button>
                    ))}
                  </div>
                  {open === task.id && (
                    <div className="mt-2 space-y-2 text-xs">
                      <p>{task.description || "Pa përshkrim."}</p>
                      {task.comments.map((comment) => <p key={comment.id}>{comment.author}: {comment.body}</p>)}
                      {task.events.map((event) => <p key={event.id} className="text-muted-foreground">{event.detail}</p>)}
                      <form onSubmit={(event) => {
                        event.preventDefault();
                        const form = new FormData(event.currentTarget);
                        void update(task.id, { comment: form.get("comment") });
                      }}>
                        <Input name="comment" placeholder="Koment" />
                      </form>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
