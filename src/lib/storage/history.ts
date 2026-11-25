import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { HistoryEntry } from "@/lib/types/resume";

interface ResumeTailorDB extends DBSchema {
  history: {
    key: string;
    value: HistoryEntry;
    indexes: { "by-date": number };
  };
}

const DB_NAME = "resume-tailor";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<ResumeTailorDB>> | null = null;

function getDb() {
  if (typeof window === "undefined") {
    throw new Error("IndexedDB is only available in the browser");
  }
  if (!dbPromise) {
    dbPromise = openDB<ResumeTailorDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const store = db.createObjectStore("history", { keyPath: "id" });
        store.createIndex("by-date", "createdAt");
      },
    });
  }
  return dbPromise;
}

export async function listHistory(limit = 30): Promise<HistoryEntry[]> {
  const db = await getDb();
  const all = await db.getAllFromIndex("history", "by-date");
  return all.reverse().slice(0, limit);
}

export async function saveHistory(entry: HistoryEntry): Promise<void> {
  const db = await getDb();
  await db.put("history", entry);
  // Cap history size
  const all = await db.getAllFromIndex("history", "by-date");
  if (all.length > 50) {
    const toDelete = all.slice(0, all.length - 50);
    await Promise.all(toDelete.map((e) => db.delete("history", e.id)));
  }
}

export async function deleteHistory(id: string): Promise<void> {
  const db = await getDb();
  await db.delete("history", id);
}

export async function clearHistory(): Promise<void> {
  const db = await getDb();
  await db.clear("history");
}

export function makeHistoryId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
