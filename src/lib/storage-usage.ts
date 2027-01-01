import { readdir, stat } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(/* turbopackIgnore: true */ process.cwd(), "storage");

async function walk(dir: string): Promise<number> {
  let total = 0;
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += await walk(full);
    else {
      const info = await stat(full).catch(() => null);
      total += info?.size ?? 0;
    }
  }
  return total;
}

export async function clinicStorageBytes(clinicId: string) {
  const safe = clinicId.replace(/[^a-zA-Z0-9._-]/g, "_");
  return walk(path.join(ROOT, safe));
}

export function formatStorage(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(0, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
