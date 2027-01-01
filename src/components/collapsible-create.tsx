"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CollapsibleCreate({
  label,
  defaultOpen = false,
  children,
}: {
  label: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="surface-card p-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="section-title">{label}</h2>
          <p className="text-xs text-muted-foreground">{open ? "Plotëso të dhënat dhe ruaj." : "Formulari hapet kur duhet një regjistrim i ri."}</p>
        </div>
        <Button type="button" className="rounded-full" onClick={() => setOpen((value) => !value)}>
          <Plus className="size-4" />
          {open ? "Mbyll" : label}
        </Button>
      </div>
      {open && <div className="mt-3">{children}</div>}
    </section>
  );
}
