import { useEffect, useRef, useState } from "react";
import {
  Briefcase,
  CheckCircle2,
  ChevronDown,
  History,
  KeyRound,
  Lock,
  MapPin,
  MessageSquare,
  Sparkles,
  X,
} from "lucide-react";
import type { GameCharacter } from "../../data/game-characters";
import {
  generateDialogue,
  INTERACTIVE_TOPICS,
  type InteractiveDialogueChoice,
  type InteractiveDialogueTopic,
} from "../../data/game-dialogues";
import { GAME_EVIDENCES, type GameEvidenceItem } from "../../data/game-story";
import type { CharacterEngine } from "../../lib/characterEngine";
import type { RelationshipSystem } from "../../lib/relationshipSystem";
import { gameAudio } from "../../lib/gameAudio";

export interface DialogueModalProps {
  character: GameCharacter;
  locationName: string;
  sceneBackgroundUrl: string;
  sceneAtmosphereClass?: string;
  chapter: number;
  characterEngine: CharacterEngine;
  relationshipSystem: RelationshipSystem;
  evidenceIds: string[];
  completedNodeIds: string[];
  onChoiceSelected: (
    characterId: string,
    topicId: string,
    choice: InteractiveDialogueChoice,
    locationName: string
  ) => void;
  onPresentEvidence: (
    characterId: string,
    evidence: GameEvidenceItem,
    locationName: string
  ) => { unlocked: boolean; message: string };
  onClose: () => void;
}

export function DialogueModal({
  character,
  locationName,
  sceneBackgroundUrl,
  sceneAtmosphereClass,
  chapter,
  characterEngine,
  relationshipSystem,
  evidenceIds,
  completedNodeIds,
  onChoiceSelected,
  onPresentEvidence,
  onClose,
}: DialogueModalProps) {
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [fullText, setFullText] = useState<string>("");
  const [typedCount, setTypedCount] = useState<number>(0);
  const [speakerLabel, setSpeakerLabel] = useState<string>(character.name);
  const [reactionPulse, setReactionPulse] = useState<"none" | "trust_up" | "trust_down" | "secret">("none");
  const [feedback, setFeedback] = useState<{ kind: "info" | "trust" | "secret" | "warn"; text: string } | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showEvidencePicker, setShowEvidencePicker] = useState(false);
  const [imgBroken, setImgBroken] = useState(false);
  const pulseTimeoutRef = useRef<number | null>(null);

  const relState = characterEngine.getState(character.id);
  const topics: InteractiveDialogueTopic[] = INTERACTIVE_TOPICS[character.id] || [];
  const activeTopic = topics.find((t) => t.id === activeTopicId) || null;
  const trustLabel = relationshipSystem.getRelationshipLevel(character.id);
  const ownedEvidences = GAME_EVIDENCES.filter((e) => evidenceIds.includes(e.id));

  const isTyping = typedCount < fullText.length;
  const visibleText = fullText.slice(0, typedCount);

  const completedTopicCount = topics.filter((t) =>
    t.choices.some((c) => completedNodeIds.includes(c.id))
  ).length;
  const progressPct = topics.length > 0 ? Math.round((completedTopicCount / topics.length) * 100) : 0;

  const triggerReaction = (kind: "trust_up" | "trust_down" | "secret") => {
    setReactionPulse(kind);
    if (pulseTimeoutRef.current) window.clearTimeout(pulseTimeoutRef.current);
    pulseTimeoutRef.current = window.setTimeout(() => setReactionPulse("none"), 1400);
  };

  const sayLine = (text: string, speaker = character.name) => {
    setSpeakerLabel(speaker);
    setFullText(text);
    setTypedCount(0);
  };

  useEffect(() => {
    const greeting = generateDialogue({
      characterId: character.id,
      topic: "greeting",
      trust: relState.trust,
    });
    sayLine(greeting, character.name);
    setActiveTopicId(null);
    setFeedback(null);
    setShowEvidencePicker(false);
    setShowHistory(false);
    setImgBroken(false);
    return () => {
      if (pulseTimeoutRef.current) window.clearTimeout(pulseTimeoutRef.current);
    };
  }, [character.id]);

  // Real typewriter reveal synchronized with per-character Web Audio voice pips
  useEffect(() => {
    if (typedCount >= fullText.length || fullText.length === 0) return;

    const currentChar = fullText[typedCount] || "";
    const delay =
      currentChar === "." || currentChar === "!" || currentChar === "?"
        ? 110
        : currentChar === "," || currentChar === ";"
        ? 60
        : 22;

    const timer = window.setTimeout(() => {
      if (currentChar.trim().length > 0 && currentChar !== '"' && currentChar !== "“" && currentChar !== "”") {
        gameAudio.playVoicePip(character.id);
      }
      setTypedCount((c) => Math.min(fullText.length, c + 1));
    }, delay);

    return () => window.clearTimeout(timer);
  }, [typedCount, fullText, character.id]);

  // Keyboard shortcuts: Escape closes, Space/Enter finishes typing instantly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (showHistory) setShowHistory(false);
        else if (showEvidencePicker) setShowEvidencePicker(false);
        else onClose();
      } else if ((e.key === " " || e.key === "Enter") && isTyping) {
        e.preventDefault();
        setTypedCount(fullText.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isTyping, fullText.length, showHistory, showEvidencePicker, onClose]);

  const handleOpenTopic = (topic: InteractiveDialogueTopic) => {
    void gameAudio.unlock();
    if (topic.requiresTrust && relState.trust < topic.requiresTrust) {
      gameAudio.playSfx("trust_down");
      setFeedback({
        kind: "warn",
        text: `Confiança mínima necessária: ${topic.requiresTrust}%. Atual: ${relState.trust}%.`,
      });
      return;
    }
    gameAudio.playSfx("click");
    setActiveTopicId(topic.id);
    sayLine(topic.prompt, character.name);
    setFeedback(null);
    setShowEvidencePicker(false);
  };

  const handleChoose = (choice: InteractiveDialogueChoice) => {
    if (!activeTopic) return;
    void gameAudio.unlock();
    const prevTrust = relState.trust;
    onChoiceSelected(character.id, activeTopic.id, choice, locationName);
    const updatedTrust = characterEngine.getState(character.id).trust;
    const delta = updatedTrust - prevTrust;
    sayLine(choice.responseText, character.name);
    setActiveTopicId(null);

    if (delta > 0) {
      triggerReaction("trust_up");
      setFeedback({ kind: "trust", text: `Confiança +${delta}% (${updatedTrust}%) · Memória salva` });
    } else if (delta < 0) {
      triggerReaction("trust_down");
      setFeedback({ kind: "warn", text: `Confiança ${delta}% (${updatedTrust}%) · Memória salva` });
    } else {
      gameAudio.playSfx("click");
      setFeedback({ kind: "info", text: "Diálogo registrado na memória individual" });
    }
  };

  const handlePresent = (evidence: GameEvidenceItem) => {
    void gameAudio.unlock();
    const result = onPresentEvidence(character.id, evidence, locationName);
    setShowEvidencePicker(false);
    sayLine(result.message, result.unlocked ? "Segredo Revelado" : character.name);
    if (result.unlocked) {
      triggerReaction("secret");
      setFeedback({
        kind: "secret",
        text: "Novo segredo desbloqueado no dossiê!",
      });
    } else {
      gameAudio.playSfx("click");
      setFeedback({
        kind: "info",
        text: `Evidência "${evidence.title}" apresentada`,
      });
    }
  };

  const portraitGlow =
    reactionPulse === "secret"
      ? "drop-shadow(0 0 38px rgba(147,197,253,0.95))"
      : reactionPulse === "trust_up"
      ? "drop-shadow(0 0 30px rgba(59,130,246,0.85))"
      : reactionPulse === "trust_down"
      ? "drop-shadow(0 0 28px rgba(148,163,184,0.55))"
      : "drop-shadow(0 18px 40px rgba(2,6,23,0.9))";

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col justify-between overflow-hidden bg-[#040b18] text-white"
      role="dialog"
      aria-modal="true"
      aria-label={`Conversa com ${character.name}`}
    >
      {/* Fundo cinematográfico da cena */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src={sceneBackgroundUrl}
          alt=""
          className={`h-full w-full scale-105 object-cover object-center blur-[2px] ${sceneAtmosphereClass || ""}`}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#040b18]/75 via-[#061229]/45 to-[#040b18]/96" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(29,78,216,0.22),transparent_58%)]" />
        {reactionPulse === "secret" && (
          <div className="absolute inset-0 bg-blue-300/18 transition-opacity duration-700" />
        )}
      </div>

      {/* HUD superior discreto da conversa */}
      <div className="relative z-20 flex items-center justify-between gap-3 px-4 pt-4 sm:px-7 sm:pt-5">
        <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-blue-300/25 bg-[#040b18]/75 px-4 py-2 backdrop-blur-md">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-300" />
          <div className="min-w-0">
            <p className="truncate font-mono-tech text-[10px] uppercase tracking-[0.16em] text-blue-200/85">
              Cap. {chapter} · {locationName}
            </p>
            <p className="truncate text-xs font-semibold text-white">
              {character.profession} · {character.company}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Medidor rápido de confiança */}
          <div className="hidden items-center gap-3 rounded-2xl border border-blue-300/25 bg-[#040b18]/75 px-4 py-2 backdrop-blur-md sm:flex">
            <div className="text-right">
              <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-blue-200/80">
                {trustLabel}
              </p>
              <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-white/12">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0b3ba8] via-[#2563eb] to-blue-200 transition-all duration-500"
                  style={{ width: `${relState.trust}%` }}
                />
              </div>
            </div>
            <span className="font-mono-tech text-sm font-bold tabular-nums text-white">
              {relState.trust}%
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              gameAudio.playSfx("click");
              setShowHistory((v) => !v);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold backdrop-blur-md transition-colors ${
              showHistory
                ? "border-blue-300 bg-[#0b3ba8] text-white"
                : "border-blue-300/25 bg-[#040b18]/75 text-blue-100 hover:border-blue-300/60 hover:bg-[#0f2242]/90"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Histórico</span>
          </button>

          <button
            type="button"
            onClick={() => {
              gameAudio.playSfx("transition");
              onClose();
            }}
            aria-label="Sair da conversa"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-2xl border border-blue-300/25 bg-[#040b18]/75 text-white backdrop-blur-md transition-colors hover:border-white hover:bg-[#0b3ba8]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Palco central com retrato grande em destaque */}
      <div className="pointer-events-none relative z-10 flex flex-1 items-end justify-center overflow-hidden px-4">
        <div
          className="game-portrait-breathe relative flex h-[48vh] max-h-[540px] w-full max-w-[380px] items-end justify-center transition-all duration-500 sm:h-[58vh]"
          style={{ filter: portraitGlow }}
        >
          {!imgBroken ? (
            <div className="relative h-full w-full overflow-hidden rounded-t-[2.2rem] border-x border-t border-blue-200/30 bg-[#08142a]">
              <img
                src={character.portraitUrl}
                alt={character.name}
                referrerPolicy="no-referrer"
                onError={() => setImgBroken(true)}
                className="h-full w-full object-cover object-top"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#040b18] via-[#040b18]/35 to-transparent" />
            </div>
          ) : (
            <div className="flex h-full w-full items-center justify-center rounded-t-[2.2rem] border-x border-t border-blue-200/30 bg-gradient-to-b from-[#0f2242] to-[#040b18] font-display text-6xl font-extrabold text-white">
              {character.initials}
            </div>
          )}

          {/* Aura sutil quando segredo ou confiança muda */}
          {reactionPulse !== "none" && (
            <div className="pointer-events-none absolute top-6 left-1/2 -translate-x-1/2 rounded-full border border-white/50 bg-[#0b3ba8]/90 px-4 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-white shadow-lg backdrop-blur-md">
              {reactionPulse === "secret"
                ? "Segredo Desbloqueado"
                : reactionPulse === "trust_up"
                ? "Confiança +"
                : "Confiança -"}
            </div>
          )}
        </div>
      </div>

      {/* Overlay de Histórico quando aberto */}
      {showHistory && (
        <div className="fixed inset-x-4 top-20 bottom-56 z-30 mx-auto flex max-w-3xl flex-col overflow-hidden rounded-3xl border border-blue-300/35 bg-[#040b18]/94 shadow-2xl backdrop-blur-xl sm:inset-x-auto sm:w-[92%]">
          <div className="flex items-center justify-between border-b border-blue-300/20 px-5 py-3.5">
            <div>
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-blue-300">
                Memória de conversa
              </p>
              <h3 className="font-display text-base font-bold text-white">
                {character.name} · {relState.dialogueHistory.length} registros
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              className="cursor-pointer rounded-xl border border-blue-300/30 px-3 py-1.5 text-xs font-semibold text-blue-100 hover:bg-white/10"
            >
              Fechar
            </button>
          </div>
          <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
            {relState.dialogueHistory.length === 0 ? (
              <p className="py-10 text-center text-xs text-blue-200/70">
                Nenhuma fala registrada ainda nesta conversa.
              </p>
            ) : (
              relState.dialogueHistory.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-2xl border px-4 py-3 text-xs leading-relaxed ${
                    item.speaker === "gabriel"
                      ? "ml-8 border-blue-400/50 bg-[#0b3ba8]/60 text-white"
                      : item.speaker === "system"
                      ? "border-blue-300/30 bg-[#0f2242]/70 text-blue-100"
                      : "mr-8 border-white/15 bg-white/8 text-white"
                  }`}
                >
                  <p className="mb-0.5 font-mono-tech text-[10px] uppercase tracking-[0.12em] text-blue-200/80">
                    {item.speaker === "gabriel"
                      ? "Gabriel Martins"
                      : item.speaker === "system"
                      ? "Registro"
                      : character.name}
                    {" · Cap. "}
                    {item.chapter}
                  </p>
                  <p>{item.text}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Caixa inferior de Visual Novel + Escolhas */}
      <div className="relative z-20 mx-auto w-full max-w-5xl px-3 pb-4 sm:px-6 sm:pb-6">
        {/* Placa flutuante do interlocutor + feedback */}
        <div className="mb-[-1px] flex flex-wrap items-end justify-between gap-2 px-2">
          <div className="inline-flex items-center gap-2 rounded-t-2xl border-x border-t border-blue-300/45 bg-gradient-to-r from-[#0b3ba8] to-[#1d4ed8] px-5 py-2 shadow-lg">
            {speakerLabel === "Segredo Revelado" && <Sparkles className="h-3.5 w-3.5 text-white" />}
            <span className="font-display text-sm font-extrabold tracking-wide text-white">
              {speakerLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 pb-1.5">
            {feedback && (
              <span
                className={`ai-enter-soft rounded-xl border px-3 py-1 text-[11px] font-semibold backdrop-blur-md ${
                  feedback.kind === "secret"
                    ? "border-blue-200 bg-[#0b3ba8] text-white"
                    : feedback.kind === "trust"
                    ? "border-blue-300/50 bg-[#0f2242]/90 text-blue-100"
                    : feedback.kind === "warn"
                    ? "border-slate-400/50 bg-slate-900/90 text-slate-200"
                    : "border-blue-300/30 bg-[#040b18]/85 text-blue-200"
                }`}
              >
                {feedback.text}
              </span>
            )}
            <span className="hidden rounded-xl border border-blue-300/20 bg-[#040b18]/80 px-2.5 py-1 font-mono-tech text-[10px] text-blue-200/80 md:inline">
              Progresso {progressPct}%
            </span>
          </div>
        </div>

        {/* Painel translúcido metálico azul-escuro */}
        <div className="overflow-hidden rounded-3xl rounded-tl-none border border-blue-300/40 bg-[#040b18]/90 shadow-[0_24px_70px_-16px_rgba(2,6,23,0.95)] backdrop-blur-xl">
          {/* Texto do diálogo com typewriter */}
          <button
            type="button"
            onClick={() => {
              if (isTyping) setTypedCount(fullText.length);
            }}
            className="block w-full cursor-pointer px-5 pt-5 pb-4 text-left sm:px-7"
          >
            <p className="min-h-[3.6rem] text-[15.5px] leading-relaxed text-white sm:text-[17px]">
              “{visibleText}
              {isTyping ? (
                <span className="game-caret-blink ml-0.5 inline-block h-[1.1em] w-[2px] align-middle bg-blue-300" />
              ) : (
                "”"
              )}
            </p>
            {isTyping ? (
              <p className="mt-1 font-mono-tech text-[10px] uppercase tracking-[0.14em] text-blue-300/70">
                Clique para concluir fala
              </p>
            ) : (
              <div className="mt-1 flex items-center justify-end">
                <ChevronDown className="game-chevron-bounce h-4 w-4 text-blue-300" />
              </div>
            )}
          </button>

          {/* Barra divisória luminosa */}
          <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-blue-400/35 to-transparent" />

          {/* Área de tópicos / escolhas / evidências */}
          <div className="px-5 py-4 sm:px-7">
            {showEvidencePicker ? (
              <div className="ai-enter-soft space-y-3">
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-blue-200">
                    <Briefcase className="h-3.5 w-3.5 text-blue-300" />
                    Apresentar evidência para {character.name.split(" ")[0]}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowEvidencePicker(false)}
                    className="cursor-pointer text-xs font-semibold text-blue-300 hover:text-white"
                  >
                    Cancelar
                  </button>
                </div>
                {ownedEvidences.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-blue-300/25 py-4 text-center text-xs text-blue-200/70">
                    Nenhuma evidência coletada ainda. Examine os pontos luminosos na cena!
                  </p>
                ) : (
                  <div className="grid max-h-44 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                    {ownedEvidences.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => handlePresent(ev)}
                        className="cursor-pointer rounded-2xl border border-blue-300/30 bg-[#0f2242]/80 px-3.5 py-2.5 text-left transition-all hover:border-white hover:bg-[#0b3ba8]"
                      >
                        <p className="font-mono-tech text-[10px] font-bold text-blue-300">
                          {ev.code} · {ev.category}
                        </p>
                        <p className="mt-0.5 text-xs font-bold text-white">{ev.title}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : activeTopic ? (
              <div className="space-y-2">
                <div className="mb-1 flex items-center justify-between">
                  <p className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-blue-300">
                    Escolha a resposta de Gabriel Martins
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playSfx("click");
                      setActiveTopicId(null);
                    }}
                    className="cursor-pointer text-xs font-semibold text-blue-300 hover:text-white"
                  >
                    Outros assuntos
                  </button>
                </div>
                <div className="grid gap-2">
                  {activeTopic.choices.map((choice) => {
                    const alreadyPicked = completedNodeIds.includes(choice.id);
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        onClick={() => handleChoose(choice)}
                        className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-blue-300/30 bg-[#0f2242]/70 px-4 py-3 text-left text-sm font-medium text-white transition-all hover:translate-x-1 hover:border-white hover:bg-[#0b3ba8]"
                      >
                        <span>{choice.label}</span>
                        {alreadyPicked && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-300 group-hover:text-white" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {topics.map((topic) => {
                  const locked = Boolean(topic.requiresTrust && relState.trust < topic.requiresTrust);
                  const done = topic.choices.some((c) => completedNodeIds.includes(c.id));
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => handleOpenTopic(topic)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-2xl border px-4 py-2.5 text-left text-xs font-semibold transition-all sm:text-[13px] ${
                        locked
                          ? "border-white/12 bg-white/5 text-blue-200/45 hover:border-white/25"
                          : "border-blue-300/30 bg-[#0f2242]/70 text-white hover:border-white hover:bg-[#0b3ba8]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        {locked ? (
                          <Lock className="h-3.5 w-3.5 shrink-0" />
                        ) : done ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-blue-300" />
                        ) : (
                          <MessageSquare className="h-3.5 w-3.5 shrink-0 text-blue-300" />
                        )}
                        <span className="truncate">{topic.label}</span>
                      </span>
                      <span className="shrink-0 font-mono-tech text-[10px] text-blue-200/80">
                        {locked ? `${topic.requiresTrust}%+` : done ? "Feito" : "Falar"}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Rodapé de ações */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => {
                  gameAudio.playSfx("click");
                  setShowEvidencePicker((v) => !v);
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  showEvidencePicker
                    ? "border-white bg-white text-[#0b3ba8]"
                    : "border-blue-300/35 bg-blue-500/15 text-blue-100 hover:border-white hover:bg-[#0b3ba8] hover:text-white"
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Evidências ({ownedEvidences.length})
              </button>

              <div className="flex items-center gap-3 text-[11px] text-blue-200/75 sm:hidden">
                <span>Confiança {relState.trust}%</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playSfx("transition");
                  onClose();
                }}
                className="cursor-pointer rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white hover:text-[#0b3ba8]"
              >
                Voltar à cena
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
