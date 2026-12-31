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
    <label className="flex h-10 cursor-pointer items-center justify-between gap-3 rounded-lg border bg-background px-3 text-sm">
      <span className="font-medium text-primary">Zgjidh dokumentin</span>
      <span className="truncate text-muted-foreground">{label}</span>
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
