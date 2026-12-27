export type CharacterMemoryType =
  | "conversation"
  | "decision"
  | "shared_info"
  | "promise"
  | "conflict"
  | "discovery"
  | "relationship"
  | "temporary";

export interface StoredCharacterMemoryEntry {
  id: string;
  content: string;
  type: CharacterMemoryType | string;
  chapter: number;
  createdAt: string;
  location?: string;
  sourceEventId?: string;
}

export interface CharacterMemoryStorageAdapter {
  getCharacterMemories(playerId: string): Promise<Record<string, StoredCharacterMemoryEntry[]> | null>;
  saveCharacterMemories(
    playerId: string,
    memories: Record<string, StoredCharacterMemoryEntry[]>
  ): Promise<void>;
  clearTemporaryMemories(playerId: string): Promise<void>;
}

const MEMORY_STORAGE_PREFIX = "ia_digital_game_memories_v1_";

export function createLocalMemoryStorageAdapter(): CharacterMemoryStorageAdapter {
  return {
    async getCharacterMemories(playerId: string) {
      try {
        const raw = localStorage.getItem(`${MEMORY_STORAGE_PREFIX}${playerId}`);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === "object" ? parsed : {};
      } catch {
        return {};
      }
    },
    async saveCharacterMemories(playerId, memories) {
      try {
        localStorage.setItem(`${MEMORY_STORAGE_PREFIX}${playerId}`, JSON.stringify(memories));
      } catch {
        // ignore quota errors
      }
    },
    async clearTemporaryMemories(playerId) {
      try {
        const raw = localStorage.getItem(`${MEMORY_STORAGE_PREFIX}${playerId}`);
        if (!raw) return;
        const parsed = JSON.parse(raw) as Record<string, StoredCharacterMemoryEntry[]>;
        if (!parsed || typeof parsed !== "object") return;
        for (const key of Object.keys(parsed)) {
          if (Array.isArray(parsed[key])) {
            parsed[key] = parsed[key].filter((m) => m.type !== "temporary");
          }
        }
        localStorage.setItem(`${MEMORY_STORAGE_PREFIX}${playerId}`, JSON.stringify(parsed));
      } catch {
        // ignore
      }
    },
  };
}

function generateMemoryId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `mem_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export class CharacterMemory {
  private storage: CharacterMemoryStorageAdapter;
  public memories: Record<string, StoredCharacterMemoryEntry[]>;

  constructor(storageAdapter: CharacterMemoryStorageAdapter = createLocalMemoryStorageAdapter()) {
    this.storage = storageAdapter;
    this.memories = {};
  }

  async load(playerId: string): Promise<Record<string, StoredCharacterMemoryEntry[]>> {
    this.memories = (await this.storage.getCharacterMemories(playerId)) || {};
    return this.memories;
  }

  async add(
    playerId: string,
    characterId: string,
    entry: {
      content: string;
      type: CharacterMemoryType | string;
      chapter?: number;
      location?: string;
      sourceEventId?: string;
    }
  ): Promise<StoredCharacterMemoryEntry[]> {
    if (!entry?.content || !entry?.type) {
      throw new Error("Memória narrativa inválida.");
    }
    const history = this.memories[characterId] || [];
    const duplicate = history.some(
      (item) => item.content === entry.content && item.type === entry.type
    );
    if (!duplicate) {
      history.push({
        id: generateMemoryId(),
        content: entry.content,
        type: entry.type,
        chapter: entry.chapter ?? 1,
        createdAt: new Date().toISOString(),
        location: entry.location,
        sourceEventId: entry.sourceEventId,
      });
    }
    this.memories[characterId] = history;
    await this.storage.saveCharacterMemories(playerId, this.memories);
    return history;
  }

  getHistory(characterId: string): StoredCharacterMemoryEntry[] {
    return this.memories[characterId] || [];
  }

  async clearAll(playerId: string): Promise<void> {
    this.memories = {};
    await this.storage.saveCharacterMemories(playerId, {});
  }

  async removeSession(playerId: string): Promise<void> {
    await this.storage.clearTemporaryMemories(playerId);
    await this.load(playerId);
  }
}
