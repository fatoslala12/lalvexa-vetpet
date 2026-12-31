import { Badge } from "@/components/ui/badge";
import { appointmentStatusLabel, invoiceStatusLabel, patientStatusLabel } from "@/lib/labels";
import type { AppointmentStatus, InvoiceStatus, PatientStatus } from "@/generated/prisma/client";

const appointmentTone: Record<AppointmentStatus, string> = {
  SCHEDULED: "bg-secondary text-secondary-foreground",
  CHECKED_IN: "bg-accent text-accent-foreground",
  IN_PROGRESS: "bg-primary/10 text-primary",
  COMPLETED: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  CANCELLED: "bg-muted text-muted-foreground",
  NO_SHOW: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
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
