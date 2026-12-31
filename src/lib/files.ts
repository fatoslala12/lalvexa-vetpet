import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

const ROOT = path.resolve(/* turbopackIgnore: true */ process.cwd(), "storage");
const MAX_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const DOCUMENT_TYPES = new Set([...PHOTO_TYPES, "application/pdf"]);

function safeSegment(value: string) {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || "file";
}

export function storedPath(relative: string) {
  const full = path.resolve(/* turbopackIgnore: true */ ROOT, relative);
  if (!full.startsWith(ROOT + path.sep) && full !== ROOT) {
    throw new Error("Rruga e skedarit është e pavlefshme.");
  }
  return full;
}

export async function saveClinicFile(
  clinicId: string,
  folder: string,
  file: File,
  kind: "photo" | "document",
) {
  if (file.size <= 0 || file.size > MAX_BYTES) {
    throw new Error("Skedari duhet të jetë deri në 5 MB.");
  }
  const allowed = kind === "photo" ? PHOTO_TYPES : DOCUMENT_TYPES;
  if (!allowed.has(file.type)) {
    throw new Error(kind === "photo" ? "Fotografia duhet të jetë JPG, PNG ose WEBP." : "Lejohen JPG, PNG, WEBP dhe PDF.");
  }

  const relativeDir = path.join(/* turbopackIgnore: true */ safeSegment(clinicId), safeSegment(folder));
  const storedName = `${Date.now()}-${randomBytes(4).toString("hex")}-${safeSegment(file.name)}`;
  const relative = path.join(/* turbopackIgnore: true */ relativeDir, storedName);
  const fullDir = storedPath(relativeDir);
  await mkdir(fullDir, { recursive: true });
  await writeFile(storedPath(relative), Buffer.from(await file.arrayBuffer()));
  return { relative, fileName: file.name, mimeType: file.type };
}

export async function readStoredFile(relative: string) {
  return readFile(storedPath(relative));
}
