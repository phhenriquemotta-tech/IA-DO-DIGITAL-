import type { CharacterEngine } from "./characterEngine";

export type RelationshipDecisionType =
  | "respectful"
  | "helpful"
  | "honest"
  | "suspicious"
  | "disrespectful"
  | "false_information";

export const RELATIONSHIP_DECISION_EFFECTS: Record<RelationshipDecisionType, number> = {
  respectful: 5,
  helpful: 8,
  honest: 10,
  suspicious: -5,
  disrespectful: -10,
  false_information: -15,
};

export const RELATIONSHIP_DECISION_LABELS: Record<RelationshipDecisionType, string> = {
  respectful: "Postura respeitosa",
  helpful: "Colaboração útil",
  honest: "Honestidade direta",
  suspicious: "Abordagem desconfiada",
  disrespectful: "Falta de respeito",
  false_information: "Informação falsa",
};

export class RelationshipSystem {
  private engine: CharacterEngine;

  constructor(characterEngine: CharacterEngine) {
    this.engine = characterEngine;
  }

  registerDecision(
    characterId: string,
    decision: RelationshipDecisionType,
    meta?: { chapter?: number; location?: string; note?: string }
  ): number {
    const change = RELATIONSHIP_DECISION_EFFECTS[decision] ?? 0;
    return this.engine.changeTrust(characterId, change, meta);
  }

  getRelationshipLevel(characterId: string): string {
    const state = this.engine.getState(characterId);
    if (state.trust >= 80) return "Confiança elevada";
    if (state.trust >= 60) return "Confiança estabelecida";
    if (state.trust >= 35) return "Relação em desenvolvimento";
    if (state.trust >= 15) return "Relação distante";
    return "Pouca confiança";
  }

  canUnlockSpecialDialogue(characterId: string): boolean {
    return this.engine.getState(characterId).trust >= 60;
  }
}
