import type { BrandKitData, EstudoProjectRecord } from "../types/studio";

const DB_NAME = "ia_do_digital_projects_db";
const DB_VERSION = 1;
const STORE_PROJECTS = "estudoProjects";
const STORE_BRAND_KITS = "brandKits";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB indisponível neste navegador."));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        const ps = db.createObjectStore(STORE_PROJECTS, { keyPath: "id" });
        ps.createIndex("ownerId", "ownerId", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_BRAND_KITS)) {
        const bs = db.createObjectStore(STORE_BRAND_KITS, { keyPath: "id" });
        bs.createIndex("ownerId", "ownerId", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Erro ao abrir IndexedDB."));
  });
}

export function resolveOwnerScope(userId?: string | null): string {
  return userId && userId.trim() ? userId.trim() : "guest";
}

export async function listEstudoProjects(ownerId?: string | null): Promise<EstudoProjectRecord[]> {
  const scope = resolveOwnerScope(ownerId);
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, "readonly");
      const store = tx.objectStore(STORE_PROJECTS);
      const idx = store.index("ownerId");
      const req = idx.getAll(IDBKeyRange.only(scope));
      req.onsuccess = () => {
        const list = (req.result as EstudoProjectRecord[]) || [];
        list.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveEstudoProject(record: EstudoProjectRecord): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, "readwrite");
    tx.objectStore(STORE_PROJECTS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteEstudoProject(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, "readwrite");
    tx.objectStore(STORE_PROJECTS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listBrandKits(ownerId?: string | null): Promise<BrandKitData[]> {
  const scope = resolveOwnerScope(ownerId);
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_BRAND_KITS, "readonly");
      const idx = tx.objectStore(STORE_BRAND_KITS).index("ownerId");
      const req = idx.getAll(IDBKeyRange.only(scope));
      req.onsuccess = () => {
        const list = (req.result as BrandKitData[]) || [];
        list.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveBrandKit(kit: BrandKitData): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BRAND_KITS, "readwrite");
    tx.objectStore(STORE_BRAND_KITS).put(kit);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteBrandKit(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BRAND_KITS, "readwrite");
    tx.objectStore(STORE_BRAND_KITS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
