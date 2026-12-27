import type { CommunityPost, CommunityProfile, CommunityStory } from "../types/studio";

const DB_NAME = "ia_digital_permanent_db_v1";
const DB_VERSION = 2;
const STORE_PROFILES = "profiles";
const STORE_POSTS = "posts";
const STORE_STORIES = "stories";
const STORE_META = "meta";
const META_DELETED_POSTS_KEY = "deleted_post_ids";
const META_DELETED_STORIES_KEY = "deleted_story_ids";

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PROFILES)) {
          db.createObjectStore(STORE_PROFILES, { keyPath: "userId" });
        }
        if (!db.objectStoreNames.contains(STORE_POSTS)) {
          db.createObjectStore(STORE_POSTS, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(STORE_STORIES)) {
          db.createObjectStore(STORE_STORIES, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, "readonly");
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as T[]) : []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbPutMany<T>(storeName: string, values: T[]): Promise<void> {
  if (values.length === 0) return;
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      for (const v of values) {
        store.put(v);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbGetMeta<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_META, "readonly");
      const req = tx.objectStore(STORE_META).get(key);
      req.onsuccess = () => {
        const res = req.result as { key: string; value: T } | undefined;
        resolve(res ? res.value : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSetMeta<T>(key: string, value: T): Promise<void> {
  await idbPut(STORE_META, { key, value });
}

export async function loadPersistedProfiles(): Promise<CommunityProfile[]> {
  return idbGetAll<CommunityProfile>(STORE_PROFILES);
}

export async function savePersistedProfile(profile: CommunityProfile): Promise<void> {
  await idbPut(STORE_PROFILES, profile);
}

export async function savePersistedProfiles(profiles: CommunityProfile[]): Promise<void> {
  await idbPutMany(STORE_PROFILES, profiles);
}

export async function loadPersistedPosts(): Promise<CommunityPost[]> {
  const list = await idbGetAll<CommunityPost>(STORE_POSTS);
  return list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function savePersistedPost(post: CommunityPost): Promise<void> {
  await idbPut(STORE_POSTS, post);
}

export async function savePersistedPosts(posts: CommunityPost[]): Promise<void> {
  await idbPutMany(STORE_POSTS, posts);
}

export async function loadDeletedPostIds(): Promise<string[]> {
  const ids = await idbGetMeta<string[]>(META_DELETED_POSTS_KEY);
  return Array.isArray(ids) ? ids : [];
}

export async function deletePersistedPost(postId: string): Promise<void> {
  await idbDelete(STORE_POSTS, postId);
  const current = await loadDeletedPostIds();
  if (!current.includes(postId)) {
    await idbSetMeta(META_DELETED_POSTS_KEY, [postId, ...current].slice(0, 500));
  }
}

export function getTimestampMs(item: { updatedAt?: string; createdAt?: string } | null | undefined): number {
  if (!item) return 0;
  const raw = item.updatedAt || item.createdAt || "";
  const ms = Date.parse(raw);
  return Number.isNaN(ms) ? 0 : ms;
}

/**
 * Merges server profiles and locally persisted profiles keeping whichever edit is newer.
 * Returns both the merged list and any local profiles that need to be re-synced to the server.
 */
export function mergeProfiles(
  serverProfiles: CommunityProfile[],
  localProfiles: CommunityProfile[],
  preserveServerGraph = true,
): { merged: CommunityProfile[]; toSyncToServer: CommunityProfile[] } {
  const map = new Map<string, CommunityProfile>();
  const toSyncToServer: CommunityProfile[] = [];

  for (const sp of serverProfiles) {
    map.set(sp.userId, sp);
  }
  for (const lp of localProfiles) {
    const sp = map.get(lp.userId);
    if (!sp) {
      map.set(lp.userId, lp);
      continue;
    }
    const localMs = getTimestampMs(lp);
    const serverMs = getTimestampMs(sp);
    if (localMs > serverMs) {
      map.set(lp.userId, {
        ...lp,
        followers: preserveServerGraph
          ? sp.followers
          : sp.followers.length > 0
          ? sp.followers
          : lp.followers,
        following: preserveServerGraph
          ? sp.following
          : sp.following.length > 0
          ? sp.following
          : lp.following,
        pendingFollowRequests: preserveServerGraph
          ? sp.pendingFollowRequests
          : sp.pendingFollowRequests ?? lp.pendingFollowRequests,
        blockedUsers: preserveServerGraph
          ? sp.blockedUsers
          : sp.blockedUsers ?? lp.blockedUsers,
        highlights:
          (sp.highlights?.length || 0) >= (lp.highlights?.length || 0)
            ? sp.highlights
            : lp.highlights,
        verified: preserveServerGraph ? sp.verified : sp.verified || lp.verified,
        plan: preserveServerGraph ? sp.plan : sp.plan || lp.plan,
      });
      toSyncToServer.push(lp);
    } else if (!preserveServerGraph) {
      // Cloud profiles lack social graph arrays — preserve local arrays when cloud profile wins
      map.set(lp.userId, {
        ...sp,
        followers: sp.followers.length > 0 ? sp.followers : lp.followers,
        following: sp.following.length > 0 ? sp.following : lp.following,
        pendingFollowRequests: sp.pendingFollowRequests ?? lp.pendingFollowRequests,
        blockedUsers: sp.blockedUsers ?? lp.blockedUsers,
        highlights:
          (sp.highlights?.length || 0) > 0 ? sp.highlights : lp.highlights,
      });
    }
  }

  return {
    merged: Array.from(map.values()),
    toSyncToServer,
  };
}

/**
 * Merges server posts and locally persisted posts (including full Shorts videos)
 * respecting deleted IDs and keeping whichever edit is newer.
 */
export function mergePosts(
  serverPosts: CommunityPost[],
  localPosts: CommunityPost[],
  deletedIds: string[],
): { merged: CommunityPost[]; missingOnServer: CommunityPost[] } {
  const deletedSet = new Set(deletedIds);
  const map = new Map<string, CommunityPost>();
  const serverIdSet = new Set<string>();
  const missingOnServer: CommunityPost[] = [];

  for (const sp of serverPosts) {
    if (deletedSet.has(sp.id)) continue;
    map.set(sp.id, sp);
    serverIdSet.add(sp.id);
  }

  for (const lp of localPosts) {
    if (deletedSet.has(lp.id)) continue;
    const sp = map.get(lp.id);
    if (!sp) {
      map.set(lp.id, lp);
      if (!serverIdSet.has(lp.id)) {
        missingOnServer.push(lp);
      }
      continue;
    }
    const localMs = getTimestampMs(lp);
    const serverMs = getTimestampMs(sp);
    if (localMs > serverMs) {
      map.set(lp.id, lp);
    }
  }

  const merged = Array.from(map.values()).sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  return { merged, missingOnServer };
}

export async function loadPersistedStories(): Promise<CommunityStory[]> {
  const nowMs = Date.now();
  const list = await idbGetAll<CommunityStory>(STORE_STORIES);
  return list
    .filter((s) => Date.parse(s.expiresAt) > nowMs)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

export async function savePersistedStory(story: CommunityStory): Promise<void> {
  await idbPut(STORE_STORIES, story);
}

export async function savePersistedStories(stories: CommunityStory[]): Promise<void> {
  await idbPutMany(STORE_STORIES, stories);
}

export async function loadDeletedStoryIds(): Promise<string[]> {
  const ids = await idbGetMeta<string[]>(META_DELETED_STORIES_KEY);
  return Array.isArray(ids) ? ids : [];
}

export async function deletePersistedStory(storyId: string): Promise<void> {
  await idbDelete(STORE_STORIES, storyId);
  const current = await loadDeletedStoryIds();
  if (!current.includes(storyId)) {
    await idbSetMeta(META_DELETED_STORIES_KEY, [storyId, ...current].slice(0, 500));
  }
}

export function mergeStories(
  serverStories: CommunityStory[],
  localStories: CommunityStory[],
  deletedIds: string[],
): { merged: CommunityStory[]; missingOnServer: CommunityStory[] } {
  const nowMs = Date.now();
  const deletedSet = new Set(deletedIds);
  const map = new Map<string, CommunityStory>();
  const serverIds = new Set<string>();
  const missingOnServer: CommunityStory[] = [];

  for (const s of serverStories) {
    if (deletedSet.has(s.id) || Date.parse(s.expiresAt) <= nowMs) continue;
    map.set(s.id, s);
    serverIds.add(s.id);
  }
  for (const l of localStories) {
    if (deletedSet.has(l.id) || Date.parse(l.expiresAt) <= nowMs) continue;
    const existing = map.get(l.id);
    if (!existing) {
      map.set(l.id, l);
      if (!serverIds.has(l.id)) missingOnServer.push(l);
    } else if (!existing.mediaUrl && l.mediaUrl) {
      map.set(l.id, { ...existing, mediaUrl: l.mediaUrl });
    }
  }
  const merged = Array.from(map.values()).sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );
  return { merged, missingOnServer };
}
