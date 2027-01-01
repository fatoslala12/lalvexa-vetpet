"use client";

import { useState, type ReactNode } from "react";
import { Pencil } from "lucide-react";

export function PencilEdit({
  canEdit,
  title,
  view,
  children,
}: {
  canEdit: boolean;
  title?: string;
  view: ReactNode;
  children: (close: () => void) => ReactNode;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        {title ? <h2 className="section-title">{title}</h2> : <span />}
        {canEdit && !editing && (
          <button
            type="button"
            className="pencil-button"
            aria-label={title ? `Ndrysho ${title}` : "Ndrysho"}
            onClick={() => setEditing(true)}
          >
            <Pencil className="size-4" />
          </button>
        )}
      </div>
      {editing ? children(() => setEditing(false)) : view}
    </div>
  );
}

export function ReadField({ label, value }: { label: string; value: string }) {
  return (
    <div className="read-field">
      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 text-sm font-medium text-foreground">{value || "—"}</p>
    </div>
  );
}
