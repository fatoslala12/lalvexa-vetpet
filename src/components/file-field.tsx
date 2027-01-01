"use client";

import { useState } from "react";

export function FileField({
  name,
  accept,
  required,
}: {
  name: string;
  accept?: string;
  required?: boolean;
}) {
  const [label, setLabel] = useState("Nuk është zgjedhur dokument");
  return (
    <label className="flex min-h-10 cursor-pointer flex-wrap items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-sm">
      <span className="font-medium text-primary">Zgjidh dokumentin</span>
      <span className="min-w-0 break-all text-muted-foreground">{label}</span>
      <input
        name={name}
        type="file"
        accept={accept}
        required={required}
        className="sr-only"
        onChange={(event) => setLabel(event.target.files?.[0]?.name || "Nuk është zgjedhur dokument")}
      />
    </label>
  );
}
