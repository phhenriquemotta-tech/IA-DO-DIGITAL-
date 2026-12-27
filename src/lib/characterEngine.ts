import {
  CHARACTERS,
  CHARACTER_META,
  FULL_CHARACTERS,
  type GameCharacter,
  type OfficialCharacterBase,
} from "../data/game-characters";

export type NarrativeMemoryKind =
  | "conversation"
  | "decision"
  | "shared_info"
  | "promise"
  | "conflict"
  | "discovery"
  | "relationship";

export interface MemoryEntry {
  id: string;
  text: string;
  kind: NarrativeMemoryKind;
  chapter: number;
  location?: string;
  timestamp: number;
  sourceEventId?: string;
}

export interface DialogueLogEntry {
  id: string;
  characterId: string;
  nodeId: string;
  speaker: "character" | "gabriel" | "system";
  text: string;
  chapter: number;
  location: string;
  trustDelta?: number;
  timestamp: number;
}

export interface CharacterRelationshipState {
  trust: number;
  discovered: boolean;
  memories: string[];
  memoryLog: MemoryEntry[];
  witnessedEvents: string[];
  dialogueHistory: DialogueLogEntry[];
  unlockedSecrets: string[];
  conversations: number;
  lastChapterMet?: number;
  lastLocation?: string;
  activePromises: string[];
  conflicts: string[];
}

export type CharacterEngineSavedData = Record<string, Partial<CharacterRelationshipState>>;

export interface CharacterProfileView extends GameCharacter {
  relationshipState: CharacterRelationshipState;
}

function makeEntryId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export class CharacterEngine {
  public state: Record<string, CharacterRelationshipState>;

  constructor(savedData: CharacterEngineSavedData = {}) {
    this.state = {};
    for (const [id, raw] of Object.entries(savedData || {})) {
      const character = CHARACTERS.find((c) => c.id === id);
      if (!character) continue;
      this.state[id] = {
        trust: typeof raw.trust === "number" ? Math.max(0, Math.min(100, raw.trust)) : character.initialTrust,
        discovered: Boolean(raw.discovered),
        memories: Array.isArray(raw.memories) ? [...new Set(raw.memories.filter((m) => typeof m === "string"))] : [],
        memoryLog: Array.isArray(raw.memoryLog) ? raw.memoryLog.map((e) => ({ ...e })) : [],
        witnessedEvents: Array.isArray(raw.witnessedEvents) ? [...new Set(raw.witnessedEvents)] : [],
        dialogueHistory: Array.isArray(raw.dialogueHistory) ? raw.dialogueHistory.map((d) => ({ ...d })) : [],
        unlockedSecrets: Array.isArray(raw.unlockedSecrets) ? [...new Set(raw.unlockedSecrets)] : [],
        conversations: typeof raw.conversations === "number" ? raw.conversations : 0,
        lastChapterMet: typeof raw.lastChapterMet === "number" ? raw.lastChapterMet : undefined,
        lastLocation: typeof raw.lastLocation === "string" ? raw.lastLocation : undefined,
        activePromises: Array.isArray(raw.activePromises) ? [...new Set(raw.activePromises)] : [],
        conflicts: Array.isArray(raw.conflicts) ? [...new Set(raw.conflicts)] : [],
      };
    }
  }

  getState(id: string): CharacterRelationshipState {
    if (!this.state[id]) {
      const character = CHARACTERS.find((c) => c.id === id);
      if (!character) {
        throw new Error("Personagem não encontrado.");
      }
      this.state[id] = {
        trust: character.initialTrust,
        discovered: false,
        memories: [],
        memoryLog: [],
        witnessedEvents: [],
        dialogueHistory: [],
        unlockedSecrets: [],
        conversations: 0,
        activePromises: [],
        conflicts: [],
      };
    }
    return this.state[id];
  }

  meet(id: string, meta?: { chapter?: number; location?: string }): CharacterRelationshipState {
    const state = this.getState(id);
    const wasDiscovered = state.discovered;
    state.discovered = true;
    state.conversations += 1;
    if (meta?.chapter) state.lastChapterMet = meta.chapter;
    if (meta?.location) state.lastLocation = meta.location;
    if (!wasDiscovered && meta?.chapter) {
      this.addMemoryEntry(id, {
        text: `Primeiro encontro com Gabriel no Capítulo ${meta.chapter}${meta.location ? ` (${meta.location})` : ""}.`,
        kind: "conversation",
        chapter: meta.chapter,
        location: meta.location,
        sourceEventId: `meet_${id}`,
      });
    }
    return state;
  }

  changeTrust(id: string, amount: number, reason?: { chapter?: number; location?: string; note?: string }): number {
    const state = this.getState(id);
    const prev = state.trust;
    state.trust = Math.max(0, Math.min(100, state.trust + amount));
    const delta = state.trust - prev;
    if (reason?.note && delta !== 0) {
      this.addMemoryEntry(id, {
        text: reason.note,
        kind: "relationship",
        chapter: reason.chapter ?? state.lastChapterMet ?? 1,
        location: reason.location ?? state.lastLocation,
      });
    }
    return state.trust;
  }

  remember(id: string, memory: string, meta?: { kind?: NarrativeMemoryKind; chapter?: number; location?: string; sourceEventId?: string }): string[] {
    const state = this.getState(id);
    if (!state.memories.includes(memory)) {
      state.memories.push(memory);
      state.memoryLog.push({
        id: makeEntryId("mem"),
        text: memory,
        kind: meta?.kind ?? "discovery",
        chapter: meta?.chapter ?? state.lastChapterMet ?? 1,
        location: meta?.location ?? state.lastLocation,
        timestamp: Date.now(),
        sourceEventId: meta?.sourceEventId,
      });
    }
    if (meta?.sourceEventId && !state.witnessedEvents.includes(meta.sourceEventId)) {
      state.witnessedEvents.push(meta.sourceEventId);
    }
    return state.memories;
  }

  addMemoryEntry(
    id: string,
    entry: Omit<MemoryEntry, "id" | "timestamp">
  ): MemoryEntry[] {
    const state = this.getState(id);
    if (!state.memories.includes(entry.text)) {
      state.memories.push(entry.text);
    }
    const alreadyLogged = state.memoryLog.some(
      (m) => m.text === entry.text && m.kind === entry.kind
    );
    if (!alreadyLogged) {
      state.memoryLog.push({
        ...entry,
        id: makeEntryId("mem"),
        timestamp: Date.now(),
      });
    }
    if (entry.sourceEventId && !state.witnessedEvents.includes(entry.sourceEventId)) {
      state.witnessedEvents.push(entry.sourceEventId);
    }
    return state.memoryLog;
  }

  recordPromise(id: string, promiseText: string, chapter: number, location?: string): void {
    const state = this.getState(id);
    if (!state.activePromises.includes(promiseText)) {
      state.activePromises.push(promiseText);
    }
    this.addMemoryEntry(id, {
      text: `Promessa: ${promiseText}`,
      kind: "promise",
      chapter,
      location,
    });
  }

  recordConflict(id: string, conflictText: string, chapter: number, location?: string): void {
    const state = this.getState(id);
    if (!state.conflicts.includes(conflictText)) {
      state.conflicts.push(conflictText);
    }
    this.addMemoryEntry(id, {
      text: `Atrito: ${conflictText}`,
      kind: "conflict",
      chapter,
      location,
    });
  }

  recordDecision(id: string, decisionText: string, chapter: number, location?: string, sourceEventId?: string): void {
    this.addMemoryEntry(id, {
      text: decisionText,
      kind: "decision",
      chapter,
      location,
      sourceEventId,
    });
  }

  appendDialogue(
    id: string,
    entry: Omit<DialogueLogEntry, "id" | "characterId" | "timestamp">
  ): DialogueLogEntry[] {
    const state = this.getState(id);
    state.dialogueHistory.push({
      ...entry,
      id: makeEntryId("dlg"),
      characterId: id,
      timestamp: Date.now(),
    });
    // Cap history per character at 120 lines to keep localStorage fast
    if (state.dialogueHistory.length > 120) {
      state.dialogueHistory = state.dialogueHistory.slice(-120);
    }
    return state.dialogueHistory;
  }

  /**
   * Knowledge boundary check: a character can ONLY know facts they actually
   * witnessed or that were explicitly shared into their individual memory.
   */
  knowsEvent(id: string, eventId: string): boolean {
    const state = this.getState(id);
    return state.witnessedEvents.includes(eventId) || state.memories.includes(eventId);
  }

  canUnlockSecret(id: string, evidence: string): { allowed: boolean; reason?: string } {
    const character = CHARACTERS.find((c) => c.id === id);
    const state = this.getState(id);
    if (!character) return { allowed: false, reason: "Personagem não encontrado." };
    if (!evidence) return { allowed: false, reason: "Nenhuma evidência informada." };
    if (state.trust < 60) {
      return {
        allowed: false,
        reason: `Confiança insuficiente (${state.trust}/60). Fortaleça a relação com ${character.name.split(" ")[0]} antes de apresentar esta pista.`,
      };
    }
    if (!state.memories.includes(evidence)) {
      return {
        allowed: false,
        reason: `${character.name.split(" ")[0]} ainda não analisou ou não possui esta evidência na memória da conversa.`,
      };
    }
    return { allowed: true };
  }

  /**
   * Exact secret-gating rule: requires BOTH trust >= 60 AND the specific
   * evidence recorded in the character's individual memory.
   */
  unlockSecret(id: string, evidence: string): boolean {
    const character = CHARACTERS.find((c) => c.id === id);
    const state = this.getState(id);
    if (!character || !evidence) return false;
    if (state.trust < 60) return false;
    if (!state.memories.includes(evidence)) return false;
    if (!state.unlockedSecrets.includes(character.secret)) {
      state.unlockedSecrets.push(character.secret);
      state.memoryLog.push({
        id: makeEntryId("sec"),
        text: `Segredo revelado: ${character.secret}`,
        kind: "discovery",
        chapter: state.lastChapterMet ?? 1,
        location: state.lastLocation,
        timestamp: Date.now(),
        sourceEventId: `secret_${id}`,
      });
    }
    return true;
  }

  getCharacter(id: string): OfficialCharacterBase | null {
    return CHARACTERS.find((c) => c.id === id) || null;
  }

  getFullCharacter(id: string): GameCharacter | null {
    return FULL_CHARACTERS.find((c) => c.id === id) || null;
  }

  getProfile(id: string): CharacterProfileView | null {
    const character = this.getFullCharacter(id);
    if (!character) return null;
    return {
      ...character,
      relationshipState: this.getState(id),
    };
  }

  getAllProfiles(): CharacterProfileView[] {
    return FULL_CHARACTERS.map((char) => ({
      ...char,
      relationshipState: this.getState(char.id),
    }));
  }

  getUnlockedBenefits(id: string) {
    const meta = CHARACTER_META[id];
    const state = this.getState(id);
    if (!meta) return [];
    return meta.trustUnlocks.filter((u) => state.trust >= u.threshold);
  }

  getTrustLabel(trust: number): string {
    if (trust >= 80) return "Aliado pleno";
    if (trust >= 60) return "Alta confiança";
    if (trust >= 40) return "Abertura cautelosa";
    if (trust >= 25) return "Relação profissional";
    return "Reserva inicial";
  }

  exportState(): Record<string, CharacterRelationshipState> {
    if (typeof structuredClone === "function") {
      return structuredClone(this.state);
    }
    return JSON.parse(JSON.stringify(this.state));
  }
}
