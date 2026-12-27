import type { CharacterEngineSavedData } from "./characterEngine";
import { gameAudio } from "./gameAudio";

export interface DecisionRecord {
  id: string;
  chapter: number;
  title: string;
  choiceLabel: string;
  consequence: string;
  characterId?: string;
  timestamp: number;
}

export interface GameMissionState {
  id: string;
  completed: boolean;
  completedAt?: number;
}

export interface GameSaveData {
  version: 1;
  started: boolean;
  chapter: number;
  locationId: string;
  evidenceIds: string[];
  examinedClueIds: string[];
  decisions: DecisionRecord[];
  completedNodeIds: string[];
  missionStates: Record<string, GameMissionState>;
  characterState: CharacterEngineSavedData;
  endingId?: string;
  updatedAt: number;
  soundEnabled: boolean;
}

export interface GameSaveSlot {
  slot: 1 | 2 | 3;
  savedAt: number;
  chapter: number;
  discoveredCount: number;
  evidenceCount: number;
  data: GameSaveData;
}

const AUTO_SAVE_KEY = "ia_digital_game_ultimo_registro_v1";
const SLOTS_KEY = "ia_digital_game_ultimo_registro_slots_v1";

export function createInitialGameSave(): GameSaveData {
  return {
    version: 1,
    started: false,
    chapter: 1,
    locationId: "nexora_projetos",
    evidenceIds: [],
    examinedClueIds: [],
    decisions: [],
    completedNodeIds: [],
    missionStates: {},
    characterState: {},
    updatedAt: Date.now(),
    soundEnabled: true,
  };
}

export function loadAutoSave(): GameSaveData | null {
  try {
    const raw = localStorage.getItem(AUTO_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameSaveData>;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      ...createInitialGameSave(),
      ...parsed,
      evidenceIds: Array.isArray(parsed.evidenceIds) ? [...new Set(parsed.evidenceIds)] : [],
      examinedClueIds: Array.isArray(parsed.examinedClueIds) ? [...new Set(parsed.examinedClueIds)] : [],
      decisions: Array.isArray(parsed.decisions) ? parsed.decisions : [],
      completedNodeIds: Array.isArray(parsed.completedNodeIds) ? [...new Set(parsed.completedNodeIds)] : [],
      missionStates: parsed.missionStates && typeof parsed.missionStates === "object" ? parsed.missionStates : {},
      characterState: parsed.characterState && typeof parsed.characterState === "object" ? parsed.characterState : {},
      chapter: typeof parsed.chapter === "number" ? Math.max(1, Math.min(5, parsed.chapter)) : 1,
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
      soundEnabled: parsed.soundEnabled !== false,
    };
  } catch {
    return null;
  }
}

export function saveAutoSave(data: GameSaveData): boolean {
  try {
    const payload: GameSaveData = { ...data, updatedAt: Date.now() };
    localStorage.setItem(AUTO_SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function clearAutoSave(): void {
  try {
    localStorage.removeItem(AUTO_SAVE_KEY);
  } catch {
    // ignore
  }
}

export function loadSaveSlots(): GameSaveSlot[] {
  try {
    const raw = localStorage.getItem(SLOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeSaveSlot(slot: 1 | 2 | 3, data: GameSaveData): GameSaveSlot[] {
  const discoveredCount = Object.values(data.characterState || {}).filter((s) => s?.discovered).length;
  const entry: GameSaveSlot = {
    slot,
    savedAt: Date.now(),
    chapter: data.chapter,
    discoveredCount,
    evidenceCount: data.evidenceIds.length,
    data: typeof structuredClone === "function" ? structuredClone(data) : JSON.parse(JSON.stringify(data)),
  };
  const slots = loadSaveSlots().filter((s) => s.slot !== slot);
  const next = [...slots, entry].sort((a, b) => a.slot - b.slot);
  try {
    localStorage.setItem(SLOTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function exportSaveAsJson(data: GameSaveData): string {
  return JSON.stringify(
    {
      game: "I.A DO DIGITAL GAME | O ÚLTIMO REGISTRO",
      exportedAt: new Date().toISOString(),
      save: data,
    },
    null,
    2
  );
}

export function parseImportedSaveJson(raw: string): GameSaveData | null {
  try {
    const parsed = JSON.parse(raw);
    const candidate = parsed?.save || parsed;
    if (!candidate || typeof candidate !== "object") return null;
    if (typeof candidate.chapter !== "number" || !Array.isArray(candidate.evidenceIds)) return null;
    return {
      ...createInitialGameSave(),
      ...candidate,
      version: 1,
      chapter: Math.max(1, Math.min(5, candidate.chapter)),
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

export function playGameCue(kind: "clue" | "trust_up" | "trust_down" | "secret" | "chapter" | "click", enabled: boolean): void {
  if (!enabled || typeof window === "undefined") return;
  gameAudio.playSfx(kind);
}
