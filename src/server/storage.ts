import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

const ROOT = path.join(process.cwd(), ".data");

export const STORAGE_DIRS = {
  originals: path.join(ROOT, "documents", "originals"),
  parts: path.join(ROOT, "documents", "parts"),
  covers: path.join(ROOT, "documents", "covers"),
  versions: path.join(ROOT, "documents", "versions"),
  backups: path.join(ROOT, "backups"),
  thumbnails: path.join(ROOT, "thumbnails"),
  temp: path.join(ROOT, "temp"),
} as const;

export type StorageKind = keyof typeof STORAGE_DIRS;

export async function saveBuffer(kind: StorageKind, data: Uint8Array, ext = "pdf"): Promise<string> {
  const dir = STORAGE_DIRS[kind];
  await fs.mkdir(dir, { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  await fs.writeFile(path.join(dir, name), data);
  return name;
}

export async function readStoredFile(kind: StorageKind, storageName: string): Promise<Buffer | null> {
  const safe = path.basename(storageName);
  try {
    return await fs.readFile(path.join(STORAGE_DIRS[kind], safe));
  } catch {
    return null;
  }
}

export function isStored(storageName: string | null | undefined): boolean {
  return Boolean(storageName) && storageName !== "seed" && storageName !== "manual";
}
