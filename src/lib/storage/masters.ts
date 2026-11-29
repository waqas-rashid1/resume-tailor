import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { MasterResume } from "@/lib/types/resume";

interface MastersDB extends DBSchema {
  masters: {
    key: string;
    value: MasterResume;
    indexes: { "by-updated": number };
  };
}

const DB_NAME = "resume-tailor-masters";
const DB_VERSION = 1;
const MAX_MASTERS = 3;

let dbPromise: Promise<IDBPDatabase<MastersDB>> | null = null;

function getDb() {
  if (typeof window === "undefined") {
    throw new Error("IndexedDB is only available in the browser");
  }
  if (!dbPromise) {
    dbPromise = openDB<MastersDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const store = db.createObjectStore("masters", { keyPath: "id" });
        store.createIndex("by-updated", "updatedAt");
      },
    });
  }
  return dbPromise;
}

export async function listMasters(): Promise<MasterResume[]> {
  const db = await getDb();
  const all = await db.getAllFromIndex("masters", "by-updated");
  return all.reverse();
}

export async function saveMaster(
  entry: Omit<MasterResume, "updatedAt"> & { updatedAt?: number },
): Promise<MasterResume> {
  const db = await getDb();
  const all = await db.getAll("masters");
  if (!all.find((m) => m.id === entry.id) && all.length >= MAX_MASTERS) {
    throw new Error(`Master library is full (max ${MAX_MASTERS}). Delete one first.`);
  }
  const value: MasterResume = {
    id: entry.id,
    name: entry.name.trim() || "Untitled master",
    resumeText: entry.resumeText,
    updatedAt: entry.updatedAt ?? Date.now(),
  };
  await db.put("masters", value);
  return value;
}

export async function deleteMaster(id: string): Promise<void> {
  const db = await getDb();
  await db.delete("masters", id);
}

export function makeMasterId(): string {
  return `master-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
