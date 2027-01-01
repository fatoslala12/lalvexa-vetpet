import Link from "next/link";
import {
  Archive,
  BadgeCheck,
  Download,
  Eye,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { ActivityEvent } from "@/lib/activity-detail";
import { auditActionText, auditResourceText } from "@/lib/audit-labels";

const actionIcon = {
  CREATE: Plus,
  UPDATE: Pencil,
  DELETE: Archive,
  VIEW: Eye,
  EXPORT: Download,
  APPROVE: BadgeCheck,
  ARCHIVE: Archive,
  DENY: ShieldAlert,
  LOGIN: LogIn,
  LOGOUT: LogOut,
  LOGIN_FAILED: ShieldAlert,
  LOGIN_2FA_FAILED: ShieldAlert,
} as const;

export function EventFeed({
  events,
  empty,
}: {
  events: ActivityEvent[];
  empty: string;
}) {
  if (events.length === 0) {
    return <p className="rounded-2xl bg-[#f4f8f8] px-4 py-6 text-sm text-muted-foreground">{empty}</p>;
  }

  return (
    <ol className="event-feed">
      {events.map((event) => {
        const Icon = actionIcon[event.action as keyof typeof actionIcon] ?? ShieldCheck;
        return (
          <li key={event.id} className="event-card">
            <span className="event-icon" aria-hidden>
              <Icon className="size-4" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold tracking-tight">{event.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{event.summary}</p>
                </div>
                <time className="shrink-0 rounded-full bg-[#132238] px-2.5 py-1 text-[11px] font-medium text-white">{event.at}</time>
              </div>
              <dl className="event-facts">
                <div><dt>Kush</dt><dd>{event.actor}</dd></div>
                <div><dt>Roli</dt><dd>{event.role}</dd></div>
                <div><dt>Veprimi</dt><dd>{auditActionText(event.action)}</dd></div>
                <div><dt>Moduli</dt><dd>{auditResourceText(event.resource)}</dd></div>
                <div><dt>Adresa IP</dt><dd>{event.ip || "E paregjistruar"}</dd></div>
                {event.facts.map((fact) => (
                  <div key={`${event.id}-${fact.label}-${fact.value}`}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>
                ))}
              </dl>
              {event.href && (
                <Link href={event.href} className="mt-2 inline-flex text-xs font-medium text-primary">
                  Hap regjistrimin
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
