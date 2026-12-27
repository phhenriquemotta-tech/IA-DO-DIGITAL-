import type { ChatMessage, LibraryItem } from "../types/studio";

const BASE_LIBRARY_KEY = "ia_do_digital_library_v1";
const BASE_CHAT_KEY = "ia_do_digital_chat_v1";
const THEME_KEY = "ia_do_digital_theme_v1";

function getLibraryKey(userId?: string | null): string {
  return userId ? `${BASE_LIBRARY_KEY}_${userId}` : BASE_LIBRARY_KEY;
}

function getChatKey(userId?: string | null): string {
  return userId ? `${BASE_CHAT_KEY}_${userId}` : BASE_CHAT_KEY;
}

export function loadLibrary(userId?: string | null): LibraryItem[] {
  try {
    const key = getLibraryKey(userId);
    let raw = window.localStorage.getItem(key);
    // For logged-in users with an empty isolated vault, don't mix guest creations automatically
    // unless key is the guest key
    if (!raw && !userId) {
      raw = window.localStorage.getItem(BASE_LIBRARY_KEY);
    }
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LibraryItem[]) : [];
  } catch {
    return [];
  }
}

export function saveLibrary(items: LibraryItem[], userId?: string | null): void {
  const key = getLibraryKey(userId);
  const sliced = items.slice(0, 80);
  try {
    window.localStorage.setItem(key, JSON.stringify(sliced));
  } catch {
    const stripHeavy = (list: LibraryItem[], dropCoverImage: boolean) =>
      list.map((item) => {
        if (item.payload && typeof item.payload === "object") {
          const copy = { ...(item.payload as Record<string, unknown>) };
          delete copy.vocalAudioBase64;
          if (dropCoverImage) delete copy.coverImageDataUrl;
          return { ...item, payload: copy };
        }
        return item;
      });
    try {
      window.localStorage.setItem(key, JSON.stringify(stripHeavy(sliced, false)));
    } catch {
      try {
        window.localStorage.setItem(key, JSON.stringify(stripHeavy(sliced.slice(0, 35), true)));
      } catch {
        // Ignore persistent storage quota exhaustion
      }
    }
  }
}

export function addLibraryItem(item: LibraryItem, userId?: string | null): LibraryItem[] {
  const existing = loadLibrary(userId).filter((x) => x.id !== item.id);
  const next = [item, ...existing];
  saveLibrary(next, userId);
  return next;
}

export function updateLibraryItem(
  id: string,
  patch: Partial<LibraryItem>,
  userId?: string | null,
): LibraryItem[] {
  const existing = loadLibrary(userId);
  const next = existing.map((x) => (x.id === id ? { ...x, ...patch } : x));
  saveLibrary(next, userId);
  return next;
}

export function removeLibraryItem(id: string, userId?: string | null): LibraryItem[] {
  const next = loadLibrary(userId).filter((x) => x.id !== id);
  saveLibrary(next, userId);
  return next;
}

const BASE_PROJECTS_KEY = "ia_do_digital_unified_projects_v1";

function getProjectsKey(userId?: string | null): string {
  return userId ? `${BASE_PROJECTS_KEY}_${userId}` : BASE_PROJECTS_KEY;
}

export function loadUnifiedProjects(userId?: string | null): import("../types/studio").UnifiedProjectRecord[] {
  try {
    const raw = window.localStorage.getItem(getProjectsKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveUnifiedProjectsList(
  projects: import("../types/studio").UnifiedProjectRecord[],
  userId?: string | null,
): void {
  try {
    window.localStorage.setItem(getProjectsKey(userId), JSON.stringify(projects.slice(0, 100)));
  } catch {
    // Ignore quota exhaustion cleanly
  }
}

export function upsertUnifiedProject(
  record: import("../types/studio").UnifiedProjectRecord,
  userId?: string | null,
): import("../types/studio").UnifiedProjectRecord[] {
  const existing = loadUnifiedProjects(userId).filter((p) => p.id !== record.id);
  const next = [record, ...existing];
  saveUnifiedProjectsList(next, userId);
  return next;
}

export function deleteUnifiedProjectRecord(
  id: string,
  userId?: string | null,
): import("../types/studio").UnifiedProjectRecord[] {
  const next = loadUnifiedProjects(userId).filter((p) => p.id !== id);
  saveUnifiedProjectsList(next, userId);
  return next;
}

export function loadChatHistory(userId?: string | null): ChatMessage[] {
  try {
    const raw = window.localStorage.getItem(getChatKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

export function saveChatHistory(messages: ChatMessage[], userId?: string | null): void {
  try {
    window.localStorage.setItem(getChatKey(userId), JSON.stringify(messages.slice(-80)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadThemePreference(): "light" | "dark" {
  try {
    const raw = window.localStorage.getItem(THEME_KEY);
    return raw === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function saveThemePreference(theme: "light" | "dark"): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore
  }
}
