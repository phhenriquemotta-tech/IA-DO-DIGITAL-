import { useState } from "react";
import {
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  Lock,
  MessageSquare,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import {
  CHARACTERS,
  FULL_CHARACTERS,
  getFullCharacterById,
  type GameCharacter,
} from "../../data/game-characters";
import type { CharacterEngine } from "../../lib/characterEngine";
import type { RelationshipSystem } from "../../lib/relationshipSystem";
import type { StoredCharacterMemoryEntry } from "../../lib/characterMemory";
import type { GameMissionState } from "../../lib/gameStorage";
import { gameAudio } from "../../lib/gameAudio";

export interface CharacterGalleryProps {
  characterEngine: CharacterEngine;
  relationshipSystem: RelationshipSystem;
  currentChapter: number;
  externalMemories: Record<string, StoredCharacterMemoryEntry[]>;
  missionStates: Record<string, GameMissionState>;
  onSelect: (id: string) => void;
  onStartDialogue: (id: string) => void;
}

type GalleryFilter = "all" | "discovered" | "NEXORA" | "Universidade" | "Independente";

export function CharacterGallery({
  characterEngine,
  relationshipSystem,
  currentChapter,
  externalMemories,
  missionStates,
  onSelect,
  onStartDialogue,
}: CharacterGalleryProps) {
  const [filter, setFilter] = useState<GalleryFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const visibleCharacters = FULL_CHARACTERS.filter((char) => {
    const state = characterEngine.getState(char.id);
    if (filter === "discovered") return state.discovered;
    if (filter === "NEXORA" || filter === "Universidade" || filter === "Independente") {
      return state.discovered && char.company === filter;
    }
    return true;
  });

  const discoveredCount = CHARACTERS.filter((c) => characterEngine.getState(c.id).discovered).length;
  const selectedChar: GameCharacter | null = selectedId ? getFullCharacterById(selectedId) : null;
  const selectedState = selectedChar ? characterEngine.getState(selectedChar.id) : null;

  const openDetails = (id: string) => {
    gameAudio.playSfx("click");
    setSelectedId(id);
    onSelect(id);
  };

  return (
    <section className="space-y-6 text-white">
      <header className="flex flex-col justify-between gap-4 border-b border-blue-300/20 pb-5 md:flex-row md:items-end">
        <div>
          <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-300">
            Dossiê confidencial · {discoveredCount} de {CHARACTERS.length} identificados
          </p>
          <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-white">
            PERSONAGENS
          </h2>
          <p className="mt-1 text-sm text-blue-100/75">
            Pessoas envolvidas em O ÚLTIMO REGISTRO. Contatos não encontrados permanecem selados.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-blue-300/20 bg-[#040b18]/75 p-1">
          {(
            [
              { id: "all", label: "Todos" },
              { id: "discovered", label: "Encontrados" },
              { id: "NEXORA", label: "NEXORA" },
              { id: "Universidade", label: "Universidade" },
              { id: "Independente", label: "Externo" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                gameAudio.playSfx("click");
                setFilter(tab.id);
              }}
              className={`cursor-pointer whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === tab.id
                  ? "bg-[#0b3ba8] text-white shadow-sm"
                  : "text-blue-200/80 hover:bg-white/10 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {visibleCharacters.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-blue-300/30 bg-[#040b18]/50 p-10 text-center">
          <UserRound className="mx-auto h-8 w-8 text-blue-300/60" />
          <p className="mt-3 font-display text-sm font-bold text-white">
            Nenhum personagem encontrado neste filtro ainda.
          </p>
          <p className="mt-1 text-xs text-blue-200/70">
            Explore os locais no Mapa de Nova Esperança para conhecer novas pessoas da história.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCharacters.map((character) => {
            const state = characterEngine.getState(character.id);
            const discovered = state.discovered;
            const trustLabel = relationshipSystem.getRelationshipLevel(character.id);
            const imgBroken = Boolean(brokenImages[character.id]);
            const statusText =
              character.storyStatusByChapter[currentChapter] ||
              character.storyStatusByChapter[Math.max(...character.chapters)] ||
              "Em andamento na investigação.";
            const canTalkNow = character.chapters.some((c) => c <= currentChapter);

            return (
              <article
                key={character.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-blue-300/25 bg-[#08142a]/85 transition-all duration-200 hover:-translate-y-1 hover:border-blue-300/70 hover:shadow-[0_18px_42px_-20px_rgba(37,99,235,0.65)]"
              >
                <button
                  type="button"
                  onClick={() => openDetails(character.id)}
                  className="relative aspect-[3/4] w-full cursor-pointer overflow-hidden bg-gradient-to-br from-[#040b18] via-[#0f2242] to-[#0b3ba8] text-left"
                >
                  {discovered && !imgBroken ? (
                    <>
                      <img
                        src={character.portraitUrl}
                        alt={`Retrato de ${character.name}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [character.id]: true }))
                        }
                        className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#040b18] via-[#040b18]/55 to-transparent" />
                      <div className="absolute inset-x-4 bottom-3.5 text-white">
                        <p className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-blue-200">
                          {character.company} · {character.age} anos
                        </p>
                        <h3 className="font-display text-lg font-extrabold leading-tight">
                          {character.name}
                        </h3>
                      </div>
                    </>
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-white">
                      <div className="flex h-20 w-20 items-center justify-center rounded-full border border-blue-300/35 bg-[#0b3ba8]/25">
                        {discovered ? (
                          <span className="font-display text-3xl font-extrabold">{character.initials}</span>
                        ) : (
                          <Lock className="h-8 w-8 text-blue-300" />
                        )}
                      </div>
                      <p className="mt-4 font-display text-base font-bold text-white">
                        {discovered ? character.name : "Identidade selada"}
                      </p>
                      <p className="mt-1 text-xs text-blue-200/75">
                        {discovered
                          ? `${character.profession} · ${character.company}`
                          : canTalkNow
                          ? "Disponível para encontro no mapa"
                          : `Surge no Capítulo ${Math.min(...character.chapters)}+`}
                      </p>
                    </div>
                  )}
                </button>

                <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-semibold text-blue-300">
                        {discovered ? character.profession : "Ainda não encontrado"}
                      </span>
                      {discovered && (
                        <span className="shrink-0 font-mono-tech text-[10px] tabular-nums text-blue-200/70">
                          {state.memories.length} mem.
                        </span>
                      )}
                    </div>

                    <p className="line-clamp-2 text-[13px] leading-relaxed text-blue-100/75">
                      {discovered
                        ? character.biography
                        : "Dados bloqueados até o primeiro encontro com Gabriel Martins."}
                    </p>

                    {discovered && (
                      <>
                        <p className="text-[11px] text-blue-200/75">
                          <strong className="font-semibold text-white">Situação:</strong> {statusText}
                        </p>
                        <div className="pt-1">
                          <div className="mb-1 flex items-center justify-between text-[11px]">
                            <span className="font-medium text-blue-200">{trustLabel}</span>
                            <span className="font-mono-tech font-bold tabular-nums text-white">
                              {state.trust}%
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#0b3ba8] via-[#2563eb] to-blue-200 transition-all duration-300"
                              style={{ width: `${state.trust}%` }}
                            />
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                    <button
                      type="button"
                      onClick={() => openDetails(character.id)}
                      className="cursor-pointer text-xs font-bold text-blue-300 hover:text-white"
                    >
                      {discovered ? "Abrir dossiê" : "Ver arquivo"}
                    </button>
                    {discovered ? (
                      <button
                        type="button"
                        onClick={() => onStartDialogue(character.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1d4ed8]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        Conversar
                      </button>
                    ) : canTalkNow ? (
                      <button
                        type="button"
                        onClick={() => onStartDialogue(character.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-blue-300/40 bg-blue-500/15 px-3 py-1.5 text-xs font-semibold text-blue-100 hover:bg-[#0b3ba8] hover:text-white"
                      >
                        Encontrar
                      </button>
                    ) : (
                      <span className="font-mono-tech text-[10px] text-blue-200/50">
                        Cap. {Math.min(...character.chapters)}+
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal de Dossiê Completo */}
      {selectedChar && selectedState && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#020612]/85 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={selectedState.discovered ? selectedChar.name : "Personagem desconhecido"}
        >
          <div className="ai-enter-soft relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-blue-300/40 bg-[#08142a] text-white shadow-2xl">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              aria-label="Fechar dossiê"
              className="absolute right-4 top-4 z-10 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-blue-300/35 bg-[#040b18]/85 text-white transition-colors hover:bg-[#0b3ba8]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="grid max-h-[90vh] overflow-y-auto md:grid-cols-12">
              <div className="bg-gradient-to-br from-[#040b18] via-[#0f2242] to-[#0b3ba8] md:col-span-5">
                {selectedState.discovered && !brokenImages[selectedChar.id] ? (
                  <img
                    src={selectedChar.portraitUrl}
                    alt={`Retrato oficial de ${selectedChar.name}`}
                    referrerPolicy="no-referrer"
                    className="h-72 w-full object-cover object-top md:h-full"
                  />
                ) : (
                  <div className="flex h-64 flex-col items-center justify-center p-8 text-center text-white md:h-full">
                    <Lock className="h-12 w-12 text-blue-300" />
                    <p className="mt-4 font-display text-lg font-extrabold">
                      {selectedState.discovered ? selectedChar.name : "Identidade preservada"}
                    </p>
                    <p className="mt-2 text-xs text-blue-200/80">
                      Este arquivo será liberado após o primeiro encontro com Gabriel Martins.
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-5 p-6 md:col-span-7">
                {!selectedState.discovered ? (
                  <div className="space-y-4 pt-4">
                    <p className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-blue-300">
                      Arquivo selado
                    </p>
                    <h3 className="font-display text-2xl font-extrabold text-white">
                      Personagem desconhecido
                    </h3>
                    <p className="text-sm leading-relaxed text-blue-100/80">
                      Gabriel Martins ainda não encontrou esta pessoa em Nova Esperança. Biografia, personalidade e segredos permanecem ocultos até o encontro.
                    </p>
                    <div className="rounded-2xl border border-blue-300/25 bg-[#040b18]/60 p-4 text-xs text-blue-100">
                      <p className="font-bold text-white">Disponibilidade na narrativa</p>
                      <p className="mt-1">Capítulos: {selectedChar.chapters.join(", ")}.</p>
                    </div>
                    {selectedChar.chapters.some((c) => c <= currentChapter) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(null);
                          onStartDialogue(selectedChar.id);
                        }}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0b3ba8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8]"
                      >
                        <MessageSquare className="h-4 w-4" />
                        Iniciar primeiro encontro
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <div>
                      <p className="flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-[0.12em] text-blue-300">
                        <Building2 className="h-3.5 w-3.5" />
                        {selectedChar.company} · {selectedChar.age} anos
                      </p>
                      <h3 className="mt-1 font-display text-2xl font-extrabold text-white">
                        {selectedChar.name}
                      </h3>
                      <p className="text-sm font-semibold text-blue-100/85">
                        {selectedChar.profession}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-blue-300/25 bg-[#040b18]/65 p-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-white">
                          {relationshipSystem.getRelationshipLevel(selectedChar.id)}
                        </span>
                        <span className="font-mono-tech font-bold tabular-nums text-blue-300">
                          Confiança {selectedState.trust}%
                        </span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#0b3ba8] via-[#2563eb] to-blue-200 transition-all duration-300"
                          style={{ width: `${selectedState.trust}%` }}
                        />
                      </div>
                      <p className="mt-2 text-xs text-blue-100/75">
                        {selectedChar.relationship} · {selectedState.conversations} conversa(s).
                      </p>
                    </div>

                    <div className="space-y-3 text-[13px] leading-relaxed text-blue-100/85">
                      <div>
                        <h4 className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.14em] text-blue-300">
                          Biografia
                        </h4>
                        <p className="mt-1">{selectedChar.biography}</p>
                      </div>
                      <div>
                        <h4 className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.14em] text-blue-300">
                          Personalidade e estilo
                        </h4>
                        <p className="mt-1">
                          {selectedChar.personality.join(", ")} · {selectedChar.speakingStyle}.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.14em] text-blue-300">
                          Aparência
                        </h4>
                        <p className="mt-1">
                          Cabelo: {selectedChar.appearance.hair} · Olhos: {selectedChar.appearance.eyes} · Vestimenta: {selectedChar.appearance.clothing}.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.14em] text-blue-300">
                          Objetivo atual
                        </h4>
                        <p className="mt-1">{selectedChar.objective}</p>
                      </div>
                    </div>

                    {/* Relações conhecidas */}
                    <div className="space-y-2 border-t border-white/10 pt-4">
                      <h4 className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.14em] text-blue-300">
                        Relações conhecidas
                      </h4>
                      <div className="space-y-2">
                        {selectedChar.interCharacterRelations.map((rel) => {
                          const target = getFullCharacterById(rel.targetId);
                          const targetDiscovered = target
                            ? characterEngine.getState(target.id).discovered
                            : false;
                          return (
                            <div
                              key={rel.targetId}
                              className="rounded-xl border border-blue-300/20 bg-[#040b18]/60 px-3 py-2 text-xs"
                            >
                              <p className="font-bold text-white">
                                {targetDiscovered && target ? target.name : "Contato ainda não identificado"} · {rel.label}
                              </p>
                              <p className="text-blue-100/75">
                                {targetDiscovered
                                  ? rel.summary
                                  : "Detalhes liberados quando Gabriel conhecer ambas as pessoas."}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Desbloqueios e Missão Secundária */}
                    <div className="space-y-2 border-t border-white/10 pt-4">
                      <h4 className="flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-[0.14em] text-blue-300">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Desbloqueios de confiança
                      </h4>
                      <div className="space-y-1.5">
                        {selectedChar.trustUnlocks.map((unlock) => {
                          const unlocked = selectedState.trust >= unlock.threshold;
                          return (
                            <div
                              key={`${selectedChar.id}_${unlock.threshold}`}
                              className={`flex items-start gap-2 rounded-xl px-3 py-2 text-xs ${
                                unlocked
                                  ? "border border-blue-300/30 bg-[#0b3ba8]/30 text-white"
                                  : "bg-white/5 text-blue-200/50"
                              }`}
                            >
                              {unlocked ? (
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-300" />
                              ) : (
                                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                              )}
                              <div>
                                <p className="font-bold">
                                  {unlock.title} · {unlock.threshold}%+
                                </p>
                                <p>{unlocked ? unlock.description : "Fortaleça a confiança para liberar."}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="rounded-xl border border-blue-300/20 bg-[#040b18]/60 p-3 text-xs">
                        <p className="font-bold text-white">
                          Missão secundária: {selectedChar.sideMission.title}
                        </p>
                        <p className="mt-0.5 text-blue-100/75">{selectedChar.sideMission.description}</p>
                        <p className="mt-1 font-semibold text-blue-300">
                          {missionStates[selectedChar.sideMission.id]?.completed
                            ? "Concluída"
                            : selectedState.trust >= selectedChar.sideMission.requiredTrust
                            ? "Disponível na conversa"
                            : `Requer confiança ${selectedChar.sideMission.requiredTrust}%+`}
                        </p>
                      </div>
                    </div>

                    {/* Segredo */}
                    <div className="space-y-2 border-t border-white/10 pt-4">
                      <h4 className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.14em] text-blue-300">
                        Segredo investigativo
                      </h4>
                      {selectedState.unlockedSecrets.length > 0 ? (
                        <div className="rounded-xl border border-blue-300/45 bg-gradient-to-r from-[#0b3ba8] to-[#1d4ed8] p-4 text-xs leading-relaxed text-white">
                          <p className="font-bold text-blue-100">Segredo revelado</p>
                          <p className="mt-1">{selectedState.unlockedSecrets[0]}</p>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-blue-300/30 bg-[#040b18]/50 p-3.5 text-xs text-blue-200/80">
                          <p className="font-semibold text-white">Ainda oculto</p>
                          <p className="mt-0.5">{selectedChar.secretUnlockHint}</p>
                        </div>
                      )}
                    </div>

                    {/* Memórias */}
                    <div className="space-y-2 border-t border-white/10 pt-4">
                      <h4 className="flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-[0.14em] text-blue-300">
                        <BookOpen className="h-3.5 w-3.5" />
                        Memória narrativa ({Math.max(selectedState.memoryLog.length, (externalMemories[selectedChar.id] || []).length)})
                      </h4>
                      {selectedState.memoryLog.length === 0 && (externalMemories[selectedChar.id] || []).length === 0 ? (
                        <p className="text-xs text-blue-200/60">
                          Nenhum evento registrado ainda com {selectedChar.name.split(" ")[0]}.
                        </p>
                      ) : (
                        <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                          {selectedState.memoryLog.map((entry) => (
                            <div
                              key={entry.id}
                              className="flex items-start gap-2 rounded-xl border border-blue-300/15 bg-[#040b18]/55 px-3 py-2 text-xs text-blue-100/85"
                            >
                              <Clock className="mt-0.5 h-3 w-3 shrink-0 text-blue-300" />
                              <div>
                                <p>{entry.text}</p>
                                <p className="text-[10px] text-blue-200/60">
                                  Cap. {entry.chapter}
                                  {entry.location ? ` · ${entry.location}` : ""}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end gap-2 border-t border-white/10 pt-4">
                      <button
                        type="button"
                        onClick={() => setSelectedId(null)}
                        className="cursor-pointer rounded-xl border border-blue-300/30 px-4 py-2 text-xs font-semibold text-blue-100 hover:bg-white/10"
                      >
                        Fechar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(null);
                          onStartDialogue(selectedChar.id);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d4ed8]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        Conversar agora
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default CharacterGallery;
