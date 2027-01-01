"use client";

import { useMemo, useState } from "react";
import { EventFeed } from "@/components/event-feed";
import type { ActivityEvent } from "@/lib/activity-detail";
import { auditActionText, auditResourceText } from "@/lib/audit-labels";

export function AuditRegister({ events }: { events: ActivityEvent[] }) {
  const [query, setQuery] = useState("");
  const [action, setAction] = useState("");
  const [resource, setResource] = useState("");

  const actions = useMemo(() => [...new Set(events.map((event) => event.action))], [events]);
  const resources = useMemo(() => [...new Set(events.map((event) => event.resource))], [events]);
  const visible = events.filter((event) => {
    const haystack = `${event.title} ${event.summary} ${event.actor} ${event.facts.map((fact) => fact.value).join(" ")}`.toLowerCase();
    return (!action || event.action === action)
      && (!resource || event.resource === resource)
      && (!query.trim() || haystack.includes(query.trim().toLowerCase()));
  });

  return (
    <div className="space-y-3">
      <div className="grid gap-2 md:grid-cols-3">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Kërko person, veprim ose dokument"
          className="h-10 rounded-xl border bg-white px-3 text-sm"
        />
        <select value={action} onChange={(event) => setAction(event.target.value)} className="h-10 rounded-xl border bg-white px-3 text-sm">
          <option value="">Të gjitha veprimet</option>
          {actions.map((item) => <option key={item} value={item}>{auditActionText(item)}</option>)}
        </select>
        <select value={resource} onChange={(event) => setResource(event.target.value)} className="h-10 rounded-xl border bg-white px-3 text-sm">
          <option value="">Të gjitha modulet</option>
          {resources.map((item) => <option key={item} value={item}>{auditResourceText(item)}</option>)}
        </select>
      </div>
      <p className="text-xs text-muted-foreground">{visible.length} veprime të shfaqura nga {events.length} të fundit.</p>
      <EventFeed events={visible} empty="Nuk ka hyrje auditimi për këtë kërkim." />
    </div>
  );
}
