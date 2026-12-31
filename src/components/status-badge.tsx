import { Badge } from "@/components/ui/badge";
import { appointmentStatusLabel, invoiceStatusLabel, patientStatusLabel } from "@/lib/labels";
import type { AppointmentStatus, InvoiceStatus, PatientStatus } from "@/generated/prisma/client";

const appointmentTone: Record<AppointmentStatus, string> = {
  SCHEDULED: "bg-secondary text-secondary-foreground",
  CONFIRMED: "bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  CHECKED_IN: "bg-accent text-accent-foreground",
  WAITING: "bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
  IN_PROGRESS: "bg-primary/10 text-primary",
  COMPLETED: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  CANCELLED: "bg-muted text-muted-foreground",
  NO_SHOW: "bg-orange-50 text-orange-800 dark:bg-orange-950 dark:text-orange-200",
};

export function AppointmentBadge({ status }: { status: AppointmentStatus }) {
  return <Badge className={appointmentTone[status]}>{appointmentStatusLabel[status]}</Badge>;
}

export function InvoiceBadge({ status }: { status: InvoiceStatus }) {
  return <Badge variant="secondary">{invoiceStatusLabel[status]}</Badge>;
}

export function PatientBadge({ status }: { status: PatientStatus }) {
  return <Badge variant="outline">{patientStatusLabel[status]}</Badge>;
}
