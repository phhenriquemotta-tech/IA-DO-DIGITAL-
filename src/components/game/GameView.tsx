import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Compass,
  Download,
  Eye,
  FileSearch,
  Lock,
  MapPin,
  MessageSquare,
  Music,
  Play,
  RotateCcw,
  Save,
  Search,
  Shield,
  Sliders,
  Sparkles,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  CHARACTERS,
  FULL_CHARACTERS,
  getFullCharacterById,
} from "../../data/game-characters";
import {
  GAME_ENDINGS,
  GAME_EVIDENCES,
  GAME_LOCATIONS,
  getEvidenceById,
  getLocationById,
  MAIN_MISSIONS,
  SCENE_BACKDROPS,
  STORY_CHAPTERS,
  type GameEvidenceItem,
  type GameLocationClue,
} from "../../data/game-story";
import type { InteractiveDialogueChoice } from "../../data/game-dialogues";
import { CharacterEngine } from "../../lib/characterEngine";
import { CharacterMemory, type StoredCharacterMemoryEntry } from "../../lib/characterMemory";
import { RelationshipSystem } from "../../lib/relationshipSystem";
import {
  clearAutoSave,
  createInitialGameSave,
  exportSaveAsJson,
  loadAutoSave,
  loadSaveSlots,
  parseImportedSaveJson,
  saveAutoSave,
  writeSaveSlot,
  type GameSaveData,
  type GameSaveSlot,
} from "../../lib/gameStorage";
import { gameAudio, type GameAudioSettings } from "../../lib/gameAudio";
import { SmartParticlesCanvas } from "../fx/SmartParticlesCanvas";
import { CharacterGallery } from "./CharacterGallery";
import { DialogueModal } from "./DialogueModal";

type GameOverlayId = "none" | "map" | "characters" | "missions" | "inventory" | "investigation";

interface GameViewProps {
  onBack: () => void;
}

const PLAYER_STORAGE_ID = "gabriel_martins";

export function GameView({ onBack }: GameViewProps) {
  const [saveData, setSaveData] = useState<GameSaveData>(() => loadAutoSave() || createInitialGameSave());
  const [overlay, setOverlay] = useState<GameOverlayId>("none");
  const [activeDialogueCharId, setActiveDialogueCharId] = useState<string | null>(null);
  const [activeClue, setActiveClue] = useState<GameLocationClue | null>(null);
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string | null>(null);
  const [saveSlots, setSaveSlots] = useState<GameSaveSlot[]>(() => loadSaveSlots());
  const [externalMemories, setExternalMemories] = useState<Record<string, StoredCharacterMemoryEntry[]>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [showSavesModal, setShowSavesModal] = useState(false);
  const [showAudioPopover, setShowAudioPopover] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [audioSettings, setAudioSettings] = useState<GameAudioSettings>(() => gameAudio.getSettings());
  const memoryManagerRef = useRef<CharacterMemory | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!memoryManagerRef.current) {
    memoryManagerRef.current = new CharacterMemory();
  }

  // Subscribe to persistent audio engine settings and stop music on unmount
  useEffect(() => {
    const unsub = gameAudio.subscribe(setAudioSettings);
    const unlockOnce = () => {
      void gameAudio.unlock();
    };
    window.addEventListener("pointerdown", unlockOnce, { once: true });
    return () => {
      unsub();
      window.removeEventListener("pointerdown", unlockOnce);
      gameAudio.stopAmbient();
    };
  }, []);

  // Load persistent character memories
  useEffect(() => {
    void memoryManagerRef.current?.load(PLAYER_STORAGE_ID).then((loaded) => {
      setExternalMemories({ ...loaded });
    });
  }, []);

  // Persist save state
  useEffect(() => {
    saveAutoSave(saveData);
  }, [saveData]);

  // Keep ambient soundtrack synced to current scene or menu
  const currentLocation = getLocationById(saveData.locationId) || GAME_LOCATIONS[0];
  useEffect(() => {
    if (!saveData.started) {
      gameAudio.startAmbient("menu");
    } else {
      gameAudio.startAmbient(currentLocation.audioMood);
    }
  }, [saveData.started, currentLocation.audioMood]);

  // Escape closes overlays cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !activeDialogueCharId) {
        if (showSavesModal) setShowSavesModal(false);
        else if (showAudioPopover) setShowAudioPopover(false);
        else if (activeClue) setActiveClue(null);
        else if (overlay !== "none") setOverlay("none");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeDialogueCharId, showSavesModal, showAudioPopover, activeClue, overlay]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  const { characterEngine, relationshipSystem } = useMemo(() => {
    const engine = new CharacterEngine(saveData.characterState);
    const rel = new RelationshipSystem(engine);
    return { characterEngine: engine, relationshipSystem: rel };
  }, [saveData.characterState]);

  const currentChapterInfo =
    STORY_CHAPTERS.find((c) => c.number === saveData.chapter) || STORY_CHAPTERS[0];
  const activeDialogueCharacter = activeDialogueCharId
    ? getFullCharacterById(activeDialogueCharId)
    : null;

  const discoveredCount = CHARACTERS.filter(
    (c) => characterEngine.getState(c.id).discovered
  ).length;
  const secretsUnlockedCount = CHARACTERS.reduce(
    (acc, c) => acc + characterEngine.getState(c.id).unlockedSecrets.length,
    0
  );

  const commitEngine = (
    engine: CharacterEngine,
    patch?: Partial<GameSaveData>
  ) => {
    setSaveData((prev) => ({
      ...prev,
      ...patch,
      characterState: engine.exportState(),
      updatedAt: Date.now(),
    }));
  };

  const handleStartGame = () => {
    void gameAudio.unlock().then(() => {
      gameAudio.setMuted(false);
      gameAudio.playSfx("chapter");
      gameAudio.startAmbient(currentLocation.audioMood);
    });
    setSaveData((prev) => ({ ...prev, started: true, soundEnabled: true }));
    setOverlay("none");
  };

  const handleTravel = (locationId: string) => {
    const loc = getLocationById(locationId);
    if (!loc || saveData.chapter < loc.unlockChapter) return;
    void gameAudio.unlock();
    gameAudio.playSfx("transition");
    setActiveClue(null);
    setOverlay("none");
    setSaveData((prev) => ({ ...prev, locationId: loc.id }));
    showToast(`Local: ${loc.name}`);
  };

  const handleOpenDialogue = (characterId: string) => {
    const char = getFullCharacterById(characterId);
    if (!char) return;
    void gameAudio.unlock();
    const loc = getLocationById(char.defaultLocationId) || currentLocation;
    const engine = new CharacterEngine(saveData.characterState);
    const wasDiscovered = engine.getState(characterId).discovered;
    engine.meet(characterId, { chapter: saveData.chapter, location: loc.name });
    commitEngine(engine, { locationId: loc.id });
    if (!wasDiscovered) {
      gameAudio.playSfx("clue");
      showToast(`Novo contato: ${char.name}`);
      void memoryManagerRef.current
        ?.add(PLAYER_STORAGE_ID, characterId, {
          content: `Primeiro encontro com Gabriel no Capítulo ${saveData.chapter} em ${loc.name}.`,
          type: "conversation",
          chapter: saveData.chapter,
          location: loc.name,
        })
        .then((list) => {
          setExternalMemories((prev) => ({ ...prev, [characterId]: [...list] }));
        });
    } else {
      gameAudio.playSfx("transition");
    }
    setActiveClue(null);
    setOverlay("none");
    setActiveDialogueCharId(characterId);
  };

  const handleChoiceSelected = (
    characterId: string,
    topicId: string,
    choice: InteractiveDialogueChoice,
    locationName: string
  ) => {
    const engine = new CharacterEngine(saveData.characterState);
    const rel = new RelationshipSystem(engine);
    const prevTrust = engine.getState(characterId).trust;

    if (choice.decision) {
      rel.registerDecision(characterId, choice.decision, {
        chapter: saveData.chapter,
        location: locationName,
      });
    } else if (typeof choice.customTrustDelta === "number") {
      engine.changeTrust(characterId, choice.customTrustDelta);
    }

    const nextTrust = engine.getState(characterId).trust;
    const delta = nextTrust - prevTrust;
    if (delta > 0) gameAudio.playSfx("trust_up");
    if (delta < 0) gameAudio.playSfx("trust_down");

    if (choice.memoryText) {
      engine.remember(characterId, choice.memoryText, {
        kind: choice.memoryKind || "conversation",
        chapter: saveData.chapter,
        location: locationName,
        sourceEventId: choice.id,
      });
      void memoryManagerRef.current
        ?.add(PLAYER_STORAGE_ID, characterId, {
          content: choice.memoryText,
          type: choice.memoryKind || "conversation",
          chapter: saveData.chapter,
          location: locationName,
          sourceEventId: choice.id,
        })
        .then((list) => {
          setExternalMemories((prev) => ({ ...prev, [characterId]: [...list] }));
        });
    }

    if (choice.promiseText) {
      engine.recordPromise(characterId, choice.promiseText, saveData.chapter, locationName);
    }
    if (choice.conflictText) {
      engine.recordConflict(characterId, choice.conflictText, saveData.chapter, locationName);
    }

    engine.appendDialogue(characterId, {
      nodeId: topicId,
      speaker: "gabriel",
      text: choice.label,
      chapter: saveData.chapter,
      location: locationName,
      trustDelta: delta,
    });
    engine.appendDialogue(characterId, {
      nodeId: choice.id,
      speaker: "character",
      text: choice.responseText,
      chapter: saveData.chapter,
      location: locationName,
    });

    const nextEvidenceIds =
      choice.grantEvidenceId && !saveData.evidenceIds.includes(choice.grantEvidenceId)
        ? [...saveData.evidenceIds, choice.grantEvidenceId]
        : saveData.evidenceIds;

    if (choice.grantEvidenceId && !saveData.evidenceIds.includes(choice.grantEvidenceId)) {
      const ev = getEvidenceById(choice.grantEvidenceId);
      if (ev) {
        engine.remember(characterId, ev.title, {
          kind: "shared_info",
          chapter: saveData.chapter,
          location: locationName,
        });
        gameAudio.playSfx("clue");
        showToast(`Nova evidência: ${ev.title}`);
      }
    }

    const nextDecisions = choice.decisionLog
      ? saveData.decisions.some((d) => d.id === choice.id)
        ? saveData.decisions
        : [
            ...saveData.decisions,
            {
              id: choice.id,
              chapter: saveData.chapter,
              title: choice.decisionLog.title,
              choiceLabel: choice.label,
              consequence: choice.decisionLog.consequence,
              characterId,
              timestamp: Date.now(),
            },
          ]
      : saveData.decisions;

    const nextMissionStates = { ...saveData.missionStates };
    if (choice.completeMissionId) {
      nextMissionStates[choice.completeMissionId] = {
        id: choice.completeMissionId,
        completed: true,
        completedAt: Date.now(),
      };
      showToast("Missão secundária concluída!");
    }

    const nextChapter =
      choice.unlockChapter && choice.unlockChapter > saveData.chapter
        ? Math.min(5, choice.unlockChapter)
        : saveData.chapter;

    if (nextChapter > saveData.chapter) {
      gameAudio.playSfx("chapter");
      showToast(`Capítulo ${nextChapter} desbloqueado!`);
    }

    commitEngine(engine, {
      evidenceIds: nextEvidenceIds,
      decisions: nextDecisions,
      missionStates: nextMissionStates,
      completedNodeIds: saveData.completedNodeIds.includes(choice.id)
        ? saveData.completedNodeIds
        : [...saveData.completedNodeIds, choice.id],
      chapter: nextChapter,
    });
  };

  const handlePresentEvidence = (
    characterId: string,
    evidence: GameEvidenceItem,
    locationName: string
  ): { unlocked: boolean; message: string } => {
    const char = getFullCharacterById(characterId);
    if (!char) return { unlocked: false, message: "Personagem não encontrado." };

    const engine = new CharacterEngine(saveData.characterState);
    engine.remember(characterId, evidence.title, {
      kind: "shared_info",
      chapter: saveData.chapter,
      location: locationName,
      sourceEventId: `present_${evidence.id}`,
    });
    engine.appendDialogue(characterId, {
      nodeId: `present_${evidence.id}`,
      speaker: "system",
      text: `Gabriel apresentou a evidência "${evidence.title}" (${evidence.code}).`,
      chapter: saveData.chapter,
      location: locationName,
    });

    const isMatchingEvidence = evidence.id === char.requiredEvidenceId;
    if (!isMatchingEvidence) {
      commitEngine(engine);
      return {
        unlocked: false,
        message: `Entendi a referência de "${evidence.title}". Isso ajuda no contexto, mas não é o documento central que estou aguardando para confirmar o que sei.`,
      };
    }

    const check = engine.canUnlockSecret(characterId, evidence.title);
    if (!check.allowed) {
      commitEngine(engine);
      return {
        unlocked: false,
        message:
          check.reason ||
          `Ainda não posso detalhar esse ponto. Precisamos construir mais confiança antes.`,
      };
    }

    const unlocked = engine.unlockSecret(characterId, evidence.title);
    if (unlocked) {
      gameAudio.playSfx("secret");
      void memoryManagerRef.current
        ?.add(PLAYER_STORAGE_ID, characterId, {
          content: `Segredo revelado após apresentar "${evidence.title}": ${char.secret}`,
          type: "discovery",
          chapter: saveData.chapter,
          location: locationName,
          sourceEventId: `secret_${characterId}`,
        })
        .then((list) => {
          setExternalMemories((prev) => ({ ...prev, [characterId]: [...list] }));
        });
      commitEngine(engine, {
        chapter: Math.max(saveData.chapter, 5),
      });
      return {
        unlocked: true,
        message: `${char.name.split(" ")[0]} confirmou: "${char.secret}"`,
      };
    }
    commitEngine(engine);
    return {
      unlocked: false,
      message: "Não foi possível desbloquear novas informações neste momento.",
    };
  };

  const handleExamineClue = (clue: GameLocationClue) => {
    void gameAudio.unlock();
    const isNewClue = !saveData.examinedClueIds.includes(clue.id);
    const isNewEvidence = Boolean(
      clue.grantsEvidenceId && !saveData.evidenceIds.includes(clue.grantsEvidenceId)
    );
    const nextExamined = isNewClue
      ? [...saveData.examinedClueIds, clue.id]
      : saveData.examinedClueIds;
    const nextEvidences =
      clue.grantsEvidenceId && isNewEvidence
        ? [...saveData.evidenceIds, clue.grantsEvidenceId]
        : saveData.evidenceIds;

    gameAudio.playSfx(isNewEvidence ? "clue" : "click");
    setSaveData((prev) => ({
      ...prev,
      examinedClueIds: nextExamined,
      evidenceIds: nextEvidences,
      updatedAt: Date.now(),
    }));
    if (isNewEvidence && clue.grantsEvidenceId) {
      const ev = getEvidenceById(clue.grantsEvidenceId);
      showToast(`Evidência coletada: ${ev?.title || clue.title}`);
    } else {
      showToast(`Pista revisada: ${clue.title}`);
    }
    setActiveClue(null);
  };

  const handleChooseEnding = (endingId: string) => {
    const ending = GAME_ENDINGS.find((e) => e.id === endingId);
    if (!ending) return;
    gameAudio.playSfx("chapter");
    setSaveData((prev) => ({
      ...prev,
      endingId,
      chapter: 5,
      decisions: prev.decisions.some((d) => d.id === `ending_${endingId}`)
        ? prev.decisions
        : [
            ...prev.decisions,
            {
              id: `ending_${endingId}`,
              chapter: 5,
              title: ending.title,
              choiceLabel: ending.subtitle,
              consequence: ending.summary,
              timestamp: Date.now(),
            },
          ],
      updatedAt: Date.now(),
    }));
    showToast(`Desfecho registrado: ${ending.title}`);
  };

  const handleSaveSlot = (slot: 1 | 2 | 3) => {
    const next = writeSaveSlot(slot, saveData);
    setSaveSlots(next);
    gameAudio.playSfx("clue");
    showToast(`Progresso salvo no Espaço ${slot}.`);
  };

  const handleLoadSlot = (slotEntry: GameSaveSlot) => {
    setSaveData({ ...slotEntry.data, started: true });
    setShowSavesModal(false);
    setOverlay("none");
    gameAudio.playSfx("chapter");
    showToast(`Espaço ${slotEntry.slot} carregado.`);
  };

  const handleExportJson = () => {
    const blob = new Blob([exportSaveAsJson(saveData)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `o-ultimo-registro-cap${saveData.chapter}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Arquivo de salvamento exportado.");
  };

  const handleImportJson = async (file: File) => {
    const text = await file.text();
    const parsed = parseImportedSaveJson(text);
    if (!parsed) {
      showToast("Arquivo de salvamento inválido.");
      return;
    }
    setSaveData({ ...parsed, started: true });
    setShowSavesModal(false);
    showToast("Progresso importado com sucesso.");
  };

  const handleResetGame = async () => {
    clearAutoSave();
    await memoryManagerRef.current?.clearAll(PLAYER_STORAGE_ID);
    setExternalMemories({});
    const fresh = createInitialGameSave();
    setSaveData({ ...fresh, started: true });
    setActiveDialogueCharId(null);
    setActiveClue(null);
    setOverlay("none");
    setShowResetConfirm(false);
    setShowSavesModal(false);
    gameAudio.playSfx("transition");
    showToast("Nova investigação iniciada.");
  };

  const handleTestSound = () => {
    void gameAudio.unlock().then(() => {
      gameAudio.setMuted(false);
      gameAudio.playSfx("test");
      gameAudio.startAmbient(saveData.started ? currentLocation.audioMood : "menu");
      showToast("Áudio ativo — trilha e efeitos prontos!");
    });
  };

  const evaluateMainMission = (missionId: string): boolean => {
    const m = MAIN_MISSIONS.find((x) => x.id === missionId);
    if (!m) return false;
    if (m.requirementType === "meet") {
      if (m.targetId) return characterEngine.getState(m.targetId).discovered;
      return discoveredCount >= (m.targetCount || 1);
    }
    if (m.requirementType === "evidence" && m.targetId) {
      return saveData.evidenceIds.includes(m.targetId);
    }
    if (m.requirementType === "secret") {
      return secretsUnlockedCount >= (m.targetCount || 1);
    }
    if (m.requirementType === "ending") {
      return Boolean(saveData.endingId);
    }
    return false;
  };

  const sceneCharId = currentLocation.characterIds[0] || null;
  const sceneChar = sceneCharId ? getFullCharacterById(sceneCharId) : null;
  const sceneCharState = sceneChar ? characterEngine.getState(sceneChar.id) : null;
  const selectedEvidence = selectedEvidenceId ? getEvidenceById(selectedEvidenceId) : null;
  const completedMainCount = MAIN_MISSIONS.filter((m) => evaluateMainMission(m.id)).length;
  const hasSavedProgress = discoveredCount > 0 || saveData.evidenceIds.length > 0;

  // =========================================================================
  // TELA DE TÍTULO CINEMATOGRÁFICA EM TELA CHEIA
  // =========================================================================
  if (!saveData.started) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#040b18] text-white">
        {/* Skyline futurista de Nova Esperança 2029 com Ken Burns */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={SCENE_BACKDROPS.skyline}
            alt="Nova Esperança 2029"
            className="game-ken-burns h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#040b18] via-[#040b18]/48 to-[#040b18]/72" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#040b18]/88 via-[#040b18]/35 to-transparent" />
          <SmartParticlesCanvas variant="dark" density={52} interactive={false} className="absolute inset-0 opacity-75" />
        </div>

        {/* Barra superior minimalista */}
        <div className="relative z-10 flex items-center justify-between gap-4 px-5 pt-5 sm:px-9 sm:pt-7">
          <button
            type="button"
            onClick={() => {
              gameAudio.stopAmbient();
              onBack();
            }}
            className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-blue-300/30 bg-[#040b18]/65 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:border-white hover:bg-[#0b3ba8]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Voltar à plataforma</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTestSound}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-blue-300/30 bg-[#040b18]/65 px-3.5 py-2 text-xs font-semibold text-blue-100 backdrop-blur-md transition-colors hover:border-white hover:bg-[#0b3ba8] hover:text-white"
            >
              {audioSettings.muted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4 text-blue-300" />
              )}
              <span className="hidden sm:inline">Testar áudio</span>
            </button>
            <span className="hidden rounded-2xl border border-blue-300/20 bg-[#040b18]/65 px-3.5 py-2 font-mono-tech text-[11px] uppercase tracking-[0.16em] text-blue-200 backdrop-blur-md md:inline">
              Nova Esperança · 2029
            </span>
          </div>
        </div>

        {/* Centro dramático */}
        <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-5 sm:px-9">
          <div className="max-w-2xl space-y-6">
            <div className="inline-flex items-center gap-2.5 border-l-2 border-blue-400 pl-3">
              <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.2em] text-blue-200">
                I.A DO DIGITAL GAME · Aventura Narrativa
              </span>
            </div>

            <h1 className="font-display text-[clamp(2.8rem,7vw,5.4rem)] font-black leading-[0.95] tracking-tight text-white drop-shadow-[0_12px_36px_rgba(2,6,23,0.9)]">
              O ÚLTIMO
              <br />
              <span className="bg-gradient-to-r from-white via-blue-200 to-blue-400 bg-clip-text text-transparent">
                REGISTRO
              </span>
            </h1>

            <p className="max-w-xl text-[15px] leading-relaxed text-blue-100/90 sm:text-base">
              Gabriel Martins é convocado à torre <strong className="text-white">NEXORA</strong> para investigar o desaparecimento silencioso de documentos do projeto <strong className="text-white">ARQUIVO</strong>. Sete pessoas, memórias isoladas, confiança conquistada e escolhas que mudam o desfecho.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleStartGame}
                className="group inline-flex cursor-pointer items-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#0b3ba8] via-[#1d4ed8] to-[#2563eb] px-8 py-4 text-sm font-extrabold uppercase tracking-[0.1em] text-white shadow-[0_14px_40px_-8px_rgba(37,99,235,0.75)] ring-1 ring-blue-300/60 transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_46px_-6px_rgba(59,130,246,0.9)]"
              >
                <Play className="h-4 w-4 fill-white transition-transform group-hover:scale-110" />
                {hasSavedProgress ? "Continuar investigação" : "Iniciar com som"}
              </button>

              <button
                type="button"
                onClick={() => {
                  void gameAudio.unlock();
                  gameAudio.playSfx("click");
                  setSaveData((prev) => ({ ...prev, started: true }));
                  setOverlay("characters");
                }}
                className="cursor-pointer rounded-2xl border border-blue-200/40 bg-[#08142a]/70 px-6 py-4 text-xs font-bold uppercase tracking-[0.12em] text-white backdrop-blur-md transition-colors hover:border-white hover:bg-white/15"
              >
                Dossiê de personagens
              </button>
            </div>
          </div>
        </div>

        {/* Rodapé cinematográfico discreto */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 bg-[#040b18]/55 px-5 py-4 text-xs text-blue-200/80 backdrop-blur-md sm:px-9">
          <div className="flex flex-wrap items-center gap-5">
            <span>Protagonista: <strong className="text-white">Gabriel Martins</strong></span>
            <span>Capítulo atual: <strong className="text-white">{saveData.chapter} / 5</strong></span>
            <span>Evidências: <strong className="text-white">{saveData.evidenceIds.length} / {GAME_EVIDENCES.length}</strong></span>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-blue-300">
            <Music className="h-3.5 w-3.5" /> Trilha procedural e vozes ativas
          </span>
        </div>

        {toast && (
          <div className="ai-toast-blue fixed right-5 bottom-20 z-[90] rounded-2xl border border-blue-300/50 bg-[#0b3ba8] px-4 py-2.5 text-xs font-semibold text-white">
            {toast}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // PALCO PRINCIPAL DO JOGO EM TELA CHEIA
  // =========================================================================
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#040b18] text-white">
      {/* Fundo vivo da cena atual */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          key={currentLocation.id}
          src={currentLocation.backgroundUrl}
          alt={currentLocation.name}
          className={`game-ken-burns h-full w-full object-cover object-center transition-opacity duration-500 ${
            currentLocation.atmosphereClass || ""
          } ${overlay !== "none" ? "blur-[4px] brightness-50" : ""}`}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#040b18]/72 via-[#040b18]/22 to-[#040b18]/88" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_72%_48%,rgba(11,59,168,0.22),transparent_52%)]" />
        <SmartParticlesCanvas variant="dark" density={32} interactive={false} className="absolute inset-0 opacity-50" />
      </div>

      {/* Hotspots luminosos clicáveis diretamente na cena (apenas quando nenhum overlay está aberto) */}
      {overlay === "none" && !activeDialogueCharacter && (
        <div className="absolute inset-0 z-10">
          {currentLocation.clues.map((clue) => {
            const examined = saveData.examinedClueIds.includes(clue.id);
            return (
              <button
                key={clue.id}
                type="button"
                onClick={() => {
                  void gameAudio.unlock();
                  gameAudio.playSfx(examined ? "click" : "clue");
                  setActiveClue(clue);
                }}
                style={{ left: `${clue.hotspotX}%`, top: `${clue.hotspotY}%` }}
                className="group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer"
                aria-label={`Examinar pista: ${clue.title}`}
              >
                <span className="relative flex h-12 w-12 items-center justify-center">
                  {!examined && (
                    <span className="game-pin-pulse absolute inset-0 rounded-full border-2 border-blue-300 bg-blue-400/25" />
                  )}
                  <span
                    className={`relative flex h-9 w-9 items-center justify-center rounded-full border shadow-[0_0_24px_rgba(59,130,246,0.8)] backdrop-blur-md transition-transform group-hover:scale-110 ${
                      examined
                        ? "border-blue-200/70 bg-[#0f2242]/90 text-blue-200"
                        : "border-white bg-[#0b3ba8]/95 text-white"
                    }`}
                  >
                    {examined ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <Search className="h-4 w-4" />
                    )}
                  </span>
                </span>
                <span className="mt-1 block max-w-[160px] truncate rounded-xl border border-blue-300/40 bg-[#040b18]/88 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg backdrop-blur-md transition-colors group-hover:border-white group-hover:bg-[#0b3ba8]">
                  {examined ? "Revisar pista" : "Examinar pista"}
                </span>
              </button>
            );
          })}

          {/* Personagem em cena (retrato grande à direita) */}
          {sceneChar && sceneCharState && (
            <div className="pointer-events-none fixed inset-x-0 bottom-20 flex justify-center px-5 sm:inset-x-auto sm:right-10 sm:bottom-24 sm:justify-end lg:right-16">
              <div className="game-portrait-breathe pointer-events-auto flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => handleOpenDialogue(sceneChar.id)}
                  className="group relative cursor-pointer overflow-hidden rounded-3xl border border-blue-200/45 bg-[#08142a]/80 shadow-[0_24px_60px_-14px_rgba(2,6,23,0.92)] transition-all duration-300 hover:-translate-y-1 hover:border-white hover:shadow-[0_28px_68px_-12px_rgba(37,99,235,0.75)]"
                >
                  {sceneCharState.discovered ? (
                    <div className="relative h-56 w-44 sm:h-72 sm:w-56 lg:h-[360px] lg:w-[270px]">
                      <img
                        src={sceneChar.portraitUrl}
                        alt={sceneChar.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#040b18] via-[#040b18]/55 to-transparent" />
                      <div className="absolute inset-x-3 bottom-3 text-left">
                        <p className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-blue-200">
                          Confiança {sceneCharState.trust}%
                        </p>
                        <p className="font-display text-base font-extrabold leading-tight text-white">
                          {sceneChar.name}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex h-52 w-44 flex-col items-center justify-center bg-gradient-to-b from-[#0f2242] to-[#040b18] p-5 text-center sm:h-64 sm:w-52 lg:h-[320px] lg:w-[250px]">
                      <div className="flex h-16 w-16 items-center justify-center rounded-full border border-blue-300/40 bg-[#0b3ba8]/30">
                        <Lock className="h-7 w-7 text-blue-200" />
                      </div>
                      <p className="mt-4 font-display text-sm font-extrabold text-white">
                        Contato desconhecido
                      </p>
                      <p className="mt-1 text-[11px] text-blue-200/75">
                        Aproxime-se para iniciar a cena
                      </p>
                    </div>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenDialogue(sceneChar.id)}
                  className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-gradient-to-r from-[#0b3ba8] to-[#2563eb] px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.1em] text-white shadow-[0_10px_28px_-6px_rgba(37,99,235,0.8)] ring-1 ring-blue-300/50 transition-transform hover:-translate-y-0.5"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  {sceneCharState.discovered
                    ? `Falar com ${sceneChar.name.split(" ")[0]}`
                    : "Iniciar encontro"}
                </button>
              </div>
            </div>
          )}

          {/* Contexto discreto da cena no canto inferior esquerdo */}
          <div className="pointer-events-none fixed left-5 bottom-24 hidden max-w-sm rounded-2xl border border-blue-300/25 bg-[#040b18]/72 p-4 backdrop-blur-md md:block">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-blue-300">
              {currentLocation.district}
            </p>
            <h2 className="mt-0.5 font-display text-lg font-extrabold text-white">
              {currentLocation.name}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-blue-100/80">
              {currentLocation.description}
            </p>
            <p className="mt-2 border-t border-white/10 pt-2 text-[11px] font-medium text-blue-200">
              Objetivo: {currentChapterInfo.objective}
            </p>
          </div>
        </div>
      )}

      {/* HUD superior flutuante e compacto */}
      <header className="relative z-30 flex items-center justify-between gap-2 px-3 pt-3 sm:px-6 sm:pt-4">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              gameAudio.stopAmbient();
              onBack();
            }}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-2xl border border-blue-300/25 bg-[#040b18]/78 px-3 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:border-white hover:bg-[#0b3ba8]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Sair</span>
          </button>

          <div className="min-w-0 rounded-2xl border border-blue-300/25 bg-[#040b18]/78 px-3.5 py-2 backdrop-blur-md">
            <p className="truncate font-mono-tech text-[10px] uppercase tracking-[0.14em] text-blue-300">
              Cap. {saveData.chapter}/5 · {currentChapterInfo.title}
            </p>
            <p className="truncate text-xs font-bold text-white">
              {currentLocation.name}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Status compacto */}
          <div className="hidden items-center gap-3 rounded-2xl border border-blue-300/25 bg-[#040b18]/78 px-3.5 py-2 text-[11px] font-semibold backdrop-blur-md lg:flex">
            <span className="text-blue-200">
              Contatos <strong className="font-mono-tech text-white">{discoveredCount}/7</strong>
            </span>
            <span className="text-white/20">|</span>
            <span className="text-blue-200">
              Provas <strong className="font-mono-tech text-white">{saveData.evidenceIds.length}/{GAME_EVIDENCES.length}</strong>
            </span>
            <span className="text-white/20">|</span>
            <span className="text-blue-200">
              Segredos <strong className="font-mono-tech text-white">{secretsUnlockedCount}/7</strong>
            </span>
          </div>

          {/* Controle de Áudio com Mixer completo */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                void gameAudio.unlock();
                setShowAudioPopover((v) => !v);
              }}
              aria-label="Controle de áudio"
              className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-2xl border px-3 text-xs font-semibold backdrop-blur-md transition-colors ${
                showAudioPopover
                  ? "border-white bg-[#0b3ba8] text-white"
                  : "border-blue-300/25 bg-[#040b18]/78 text-white hover:border-white hover:bg-[#0b3ba8]"
              }`}
            >
              {audioSettings.muted ? (
                <VolumeX className="h-4 w-4 text-blue-200" />
              ) : (
                <Volume2 className="h-4 w-4 text-blue-300" />
              )}
              <span className="hidden sm:inline">Áudio</span>
            </button>

            {showAudioPopover && (
              <div className="ai-enter-soft absolute right-0 top-12 z-50 w-72 rounded-3xl border border-blue-300/40 bg-[#040b18]/95 p-4 text-white shadow-2xl backdrop-blur-xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <span className="flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-[0.12em] text-blue-200">
                    <Sliders className="h-3.5 w-3.5 text-blue-300" />
                    Mixer de Áudio
                  </span>
                  <button
                    type="button"
                    onClick={() => gameAudio.toggleMute()}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase ${
                      audioSettings.muted
                        ? "bg-white/10 text-blue-200"
                        : "bg-[#0b3ba8] text-white"
                    }`}
                  >
                    {audioSettings.muted ? "Silenciado" : "Ativo"}
                  </button>
                </div>

                <div className="mt-3.5 space-y-3 text-xs">
                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-blue-100">Trilha sonora</span>
                      <span className="font-mono-tech text-[11px] text-blue-300">
                        {Math.round(audioSettings.musicVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(audioSettings.musicVolume * 100)}
                      onChange={(e) => {
                        void gameAudio.unlock();
                        gameAudio.setMusicVolume(Number(e.target.value) / 100);
                      }}
                      className="h-1.5 w-full cursor-pointer accent-blue-500"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-blue-100">Efeitos e vozes</span>
                      <span className="font-mono-tech text-[11px] text-blue-300">
                        {Math.round(audioSettings.sfxVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(audioSettings.sfxVolume * 100)}
                      onChange={(e) => {
                        void gameAudio.unlock();
                        gameAudio.setSfxVolume(Number(e.target.value) / 100);
                      }}
                      className="h-1.5 w-full cursor-pointer accent-blue-500"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={handleTestSound}
                    className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0b3ba8] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#1d4ed8]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Testar som agora
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              gameAudio.playSfx("click");
              setShowSavesModal(true);
            }}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-2xl border border-blue-300/25 bg-[#040b18]/78 px-3 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:border-white hover:bg-[#0b3ba8]"
          >
            <Save className="h-3.5 w-3.5 text-blue-300" />
            <span className="hidden sm:inline">Salvar</span>
          </button>
        </div>
      </header>

      {/* Overlays flutuantes (Mapa, Personagens, Missões, Evidências, Decisões) */}
      {overlay !== "none" && (
        <div className="relative z-20 mx-auto my-3 flex w-full max-w-6xl flex-1 overflow-hidden px-3 sm:px-6">
          <div className="ai-enter-soft flex max-h-full w-full flex-col overflow-hidden rounded-3xl border border-blue-300/35 bg-[#040b18]/90 shadow-[0_24px_80px_-16px_rgba(2,6,23,0.95)] backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
              <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-blue-300">
                {overlay === "map"
                  ? "Mapa Tático · Nova Esperança 2029"
                  : overlay === "characters"
                  ? "Dossiê de Personagens"
                  : overlay === "missions"
                  ? "Registro de Missões"
                  : overlay === "inventory"
                  ? "Arquivo de Evidências"
                  : "Investigação e Desfecho"}
              </span>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playSfx("transition");
                  setOverlay("none");
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-blue-300/30 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0b3ba8]"
              >
                <Eye className="h-3.5 w-3.5" />
                Voltar à cena
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              {overlay === "map" && (
                <div className="space-y-6">
                  <div className="relative h-80 w-full overflow-hidden rounded-3xl border border-blue-300/35 bg-[#061229] sm:h-96">
                    <img
                      src={SCENE_BACKDROPS.skyline}
                      alt=""
                      className="h-full w-full object-cover opacity-28"
                    />
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(29,78,216,0.2),rgba(4,11,24,0.88))]" />
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 100 100"
                      className="pointer-events-none absolute inset-0 h-full w-full"
                      preserveAspectRatio="none"
                    >
                      <line x1="28" y1="32" x2="52" y2="22" stroke="rgba(147,197,253,0.45)" strokeWidth="0.4" />
                      <line x1="52" y1="22" x2="74" y2="28" stroke="rgba(147,197,253,0.45)" strokeWidth="0.4" />
                      <line x1="60" y1="48" x2="52" y2="22" stroke="rgba(147,197,253,0.35)" strokeWidth="0.35" />
                      <line x1="28" y1="32" x2="24" y2="72" stroke="rgba(147,197,253,0.35)" strokeWidth="0.35" />
                      <line x1="24" y1="72" x2="48" y2="78" stroke="rgba(147,197,253,0.45)" strokeWidth="0.4" />
                      <line x1="48" y1="78" x2="74" y2="72" stroke="rgba(147,197,253,0.45)" strokeWidth="0.4" />
                      <line x1="60" y1="48" x2="74" y2="72" stroke="rgba(147,197,253,0.35)" strokeWidth="0.35" />
                    </svg>

                    {GAME_LOCATIONS.map((loc) => {
                      const unlocked = saveData.chapter >= loc.unlockChapter;
                      const active = currentLocation.id === loc.id;
                      return (
                        <button
                          key={loc.id}
                          type="button"
                          disabled={!unlocked}
                          onClick={() => handleTravel(loc.id)}
                          style={{ left: `${loc.mapX}%`, top: `${loc.mapY}%` }}
                          className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-2xl border px-3 py-2 text-left text-xs font-bold transition-all ${
                            !unlocked
                              ? "cursor-not-allowed border-white/15 bg-slate-950/75 text-white/35"
                              : active
                              ? "z-20 scale-110 cursor-pointer border-white bg-white text-[#0b3ba8] shadow-[0_0_24px_rgba(255,255,255,0.45)]"
                              : "z-10 cursor-pointer border-blue-300/60 bg-[#0b3ba8]/85 text-white shadow-lg hover:scale-105 hover:border-white hover:bg-[#1d4ed8]"
                          }`}
                        >
                          {unlocked ? (
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Lock className="h-3 w-3 shrink-0" />
                          )}
                          <span className="max-w-[115px] truncate">
                            {loc.name.replace("NEXORA — ", "").replace("Universidade — ", "")}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {GAME_LOCATIONS.map((loc) => {
                      const unlocked = saveData.chapter >= loc.unlockChapter;
                      const active = currentLocation.id === loc.id;
                      return (
                        <button
                          key={`card_${loc.id}`}
                          type="button"
                          disabled={!unlocked}
                          onClick={() => handleTravel(loc.id)}
                          className={`flex flex-col overflow-hidden rounded-2xl border text-left transition-all ${
                            !unlocked
                              ? "cursor-not-allowed border-white/10 bg-white/5 opacity-55"
                              : active
                              ? "cursor-pointer border-white bg-[#0b3ba8]/55"
                              : "cursor-pointer border-blue-300/25 bg-[#08142a]/85 hover:border-blue-300"
                          }`}
                        >
                          <div className="relative h-24 w-full overflow-hidden">
                            <img
                              src={loc.backgroundUrl}
                              alt={loc.name}
                              className={`h-full w-full object-cover ${loc.atmosphereClass || ""}`}
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#08142a] to-transparent" />
                            <span className="absolute right-2 top-2 rounded-lg bg-[#040b18]/85 px-2 py-0.5 font-mono-tech text-[10px] text-blue-200">
                              {unlocked ? (active ? "Atual" : "Viajar") : `Cap. ${loc.unlockChapter}`}
                            </span>
                          </div>
                          <div className="p-3.5">
                            <p className="font-mono-tech text-[10px] text-blue-300">{loc.district}</p>
                            <p className="mt-0.5 font-display text-sm font-bold text-white">{loc.name}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {overlay === "characters" && (
                <CharacterGallery
                  characterEngine={characterEngine}
                  relationshipSystem={relationshipSystem}
                  currentChapter={saveData.chapter}
                  externalMemories={externalMemories}
                  missionStates={saveData.missionStates}
                  onSelect={() => {}}
                  onStartDialogue={handleOpenDialogue}
                />
              )}

              {overlay === "missions" && (
                <div className="space-y-6">
                  <div className="border-b border-white/10 pb-4">
                    <p className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-blue-300">
                      {completedMainCount} de {MAIN_MISSIONS.length} principais concluídas
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
                      Missões da Investigação
                    </h2>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    {MAIN_MISSIONS.map((m) => {
                      const done = evaluateMainMission(m.id);
                      const unlocked = saveData.chapter >= m.chapter;
                      return (
                        <div
                          key={m.id}
                          className={`rounded-2xl border p-4 ${
                            done
                              ? "border-blue-300/60 bg-[#0b3ba8]/35"
                              : unlocked
                              ? "border-blue-300/25 bg-[#08142a]/85"
                              : "border-white/10 bg-white/5 opacity-60"
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono-tech font-semibold text-blue-300">
                              Capítulo {m.chapter}
                            </span>
                            <span className="font-semibold text-blue-100">
                              {done ? "Concluída" : unlocked ? "Ativa" : "Bloqueada"}
                            </span>
                          </div>
                          <h3 className="mt-2 font-display text-base font-bold text-white">
                            {m.title}
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-blue-100/75">
                            {m.description}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-3 pt-2">
                    <h3 className="font-display text-lg font-extrabold text-white">
                      Missões secundárias dos personagens
                    </h3>
                    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                      {FULL_CHARACTERS.map((char) => {
                        const st = characterEngine.getState(char.id);
                        const completed = Boolean(saveData.missionStates[char.sideMission.id]?.completed);
                        const available = st.discovered && st.trust >= char.sideMission.requiredTrust;
                        return (
                          <div
                            key={char.sideMission.id}
                            className="flex flex-col justify-between rounded-2xl border border-blue-300/20 bg-[#08142a]/85 p-4"
                          >
                            <div>
                              <p className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-blue-300">
                                {st.discovered ? char.name : "Identidade selada"}
                              </p>
                              <h4 className="mt-1 font-display text-sm font-bold text-white">
                                {st.discovered ? char.sideMission.title : "Missão bloqueada"}
                              </h4>
                              <p className="mt-1 text-xs text-blue-100/75">
                                {st.discovered
                                  ? char.sideMission.description
                                  : "Encontre esta pessoa na história para revelar a missão."}
                              </p>
                            </div>
                            <p className="mt-3 text-[11px] font-semibold text-blue-300">
                              {completed
                                ? "Concluída"
                                : available
                                ? "Disponível na conversa"
                                : st.discovered
                                ? `Requer confiança ${char.sideMission.requiredTrust}%+ (atual: ${st.trust}%)`
                                : "Não descoberta"}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {overlay === "inventory" && (
                <div className="space-y-6">
                  <div className="border-b border-white/10 pb-4">
                    <p className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-blue-300">
                      {saveData.evidenceIds.length} de {GAME_EVIDENCES.length} evidências coletadas
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
                      Inventário de Evidências
                    </h2>
                  </div>

                  {saveData.evidenceIds.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-blue-300/30 bg-[#08142a]/60 p-10 text-center">
                      <BookOpen className="mx-auto h-8 w-8 text-blue-300/70" />
                      <p className="mt-3 font-display text-sm font-bold text-white">
                        Nenhuma evidência coletada ainda.
                      </p>
                      <p className="mt-1 text-xs text-blue-200/70">
                        Clique nos pontos luminosos nas cenas ou converse com os personagens para obter provas.
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-5 lg:grid-cols-12">
                      <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
                        {GAME_EVIDENCES.filter((e) => saveData.evidenceIds.includes(e.id)).map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => {
                              gameAudio.playSfx("click");
                              setSelectedEvidenceId(ev.id);
                            }}
                            className={`cursor-pointer rounded-2xl border p-4 text-left transition-all ${
                              selectedEvidence?.id === ev.id
                                ? "border-white bg-[#0b3ba8]/60"
                                : "border-blue-300/25 bg-[#08142a]/85 hover:border-blue-300"
                            }`}
                          >
                            <p className="font-mono-tech text-[10px] font-bold text-blue-300">
                              {ev.code} · {ev.category}
                            </p>
                            <h3 className="mt-1 font-display text-sm font-bold text-white">
                              {ev.title}
                            </h3>
                            <p className="mt-1 text-xs text-blue-100/75">{ev.summary}</p>
                          </button>
                        ))}
                      </div>

                      <div className="rounded-2xl border border-blue-300/35 bg-[#08142a]/90 p-5 lg:col-span-5">
                        {selectedEvidence ? (
                          <div className="space-y-3">
                            <p className="font-mono-tech text-[10px] font-bold text-blue-300">
                              {selectedEvidence.code} · {selectedEvidence.category}
                            </p>
                            <h3 className="font-display text-lg font-extrabold text-white">
                              {selectedEvidence.title}
                            </h3>
                            <p className="text-sm leading-relaxed text-blue-100/85">
                              {selectedEvidence.content}
                            </p>
                            <p className="border-t border-white/10 pt-3 text-xs text-blue-200/75">
                              Pessoas relacionadas:{" "}
                              {selectedEvidence.linkedCharacterIds
                                .map((cid) => {
                                  const c = getFullCharacterById(cid);
                                  return c && characterEngine.getState(cid).discovered
                                    ? c.name
                                    : "Desconhecido";
                                })
                                .join(" · ")}
                            </p>
                          </div>
                        ) : (
                          <p className="text-xs text-blue-200/70">
                            Selecione um registro à esquerda para examinar o documento completo.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {overlay === "investigation" && (
                <div className="space-y-8">
                  <div className="border-b border-white/10 pb-4">
                    <h2 className="font-display text-2xl font-extrabold text-white">
                      Investigação e Decisões
                    </h2>
                    <p className="mt-1 text-sm text-blue-100/75">
                      Histórico das escolhas de Gabriel Martins e definição do desfecho oficial.
                    </p>
                  </div>

                  {/* Linha do tempo de decisões */}
                  <div className="space-y-3">
                    <h3 className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.14em] text-blue-300">
                      Registro de escolhas ({saveData.decisions.length})
                    </h3>
                    {saveData.decisions.length === 0 ? (
                      <p className="rounded-2xl border border-dashed border-blue-300/25 bg-[#08142a]/60 p-6 text-center text-xs text-blue-200/70">
                        Nenhuma decisão relevante registrada ainda. Converse com os personagens para avançar.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {saveData.decisions.map((d) => (
                          <div
                            key={d.id}
                            className="rounded-2xl border border-blue-300/25 bg-[#08142a]/85 p-4"
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-mono-tech font-bold text-blue-300">
                                Cap. {d.chapter}
                              </span>
                              <span className="text-blue-200/60">{d.title}</span>
                            </div>
                            <p className="mt-1 text-sm font-bold text-white">{d.choiceLabel}</p>
                            <p className="mt-1 text-xs text-blue-100/75">{d.consequence}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Desfechos */}
                  <div className="space-y-3 border-t border-white/10 pt-5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.14em] text-blue-300">
                        Finais disponíveis (Capítulo 5)
                      </h3>
                      <span className="text-[11px] text-blue-200/70">
                        Segredos revelados: {secretsUnlockedCount}/7
                      </span>
                    </div>
                    <div className="grid gap-3 md:grid-cols-3">
                      {GAME_ENDINGS.map((ending) => {
                        const selected = saveData.endingId === ending.id;
                        const unlocked = saveData.chapter >= 5 || secretsUnlockedCount >= 1;
                        return (
                          <div
                            key={ending.id}
                            className={`flex flex-col justify-between rounded-2xl border p-4 ${
                              selected
                                ? "border-white bg-gradient-to-br from-[#0b3ba8] to-[#1d4ed8]"
                                : "border-blue-300/25 bg-[#08142a]/85"
                            }`}
                          >
                            <div className="space-y-2">
                              <p className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-blue-200">
                                {ending.subtitle}
                              </p>
                              <h4 className="font-display text-base font-extrabold text-white">
                                {ending.title}
                              </h4>
                              <p className="text-xs leading-relaxed text-blue-100/85">
                                {ending.summary}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={!unlocked}
                              onClick={() => handleChooseEnding(ending.id)}
                              className={`mt-4 w-full cursor-pointer rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
                                selected
                                  ? "bg-white text-[#0b3ba8]"
                                  : unlocked
                                  ? "bg-[#0b3ba8] text-white hover:bg-[#1d4ed8]"
                                  : "cursor-not-allowed bg-white/10 text-blue-200/40"
                              }`}
                            >
                              {selected
                                ? "Desfecho escolhido"
                                : unlocked
                                ? "Confirmar final"
                                : "Requer Capítulo 5 ou 1 segredo"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Card flutuante de inspeção de pista dentro da cena */}
      {activeClue && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#020612]/65 p-4 backdrop-blur-sm">
          <div className="ai-enter-soft w-full max-w-md rounded-3xl border border-blue-300/45 bg-[#08142a]/96 p-6 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-blue-300">
                  Pista encontrada na cena
                </p>
                <h3 className="mt-1 font-display text-lg font-extrabold text-white">
                  {activeClue.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveClue(null)}
                className="cursor-pointer rounded-xl border border-white/15 p-1.5 text-blue-200 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-blue-100/85">
              {activeClue.description}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveClue(null)}
                className="cursor-pointer rounded-xl border border-blue-300/25 px-4 py-2 text-xs font-semibold text-blue-100 hover:bg-white/10"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => handleExamineClue(activeClue)}
                className="cursor-pointer rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white hover:bg-[#1d4ed8]"
              >
                {saveData.examinedClueIds.includes(activeClue.id)
                  ? "Confirmar leitura"
                  : "Registrar evidência"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dock inferior flutuante estilo console/visual novel */}
      <nav
        aria-label="Ações do jogo"
        className="relative z-30 flex justify-center px-3 pb-3 sm:pb-4"
      >
        <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-blue-300/35 bg-[#040b18]/88 p-1.5 shadow-[0_18px_50px_-10px_rgba(2,6,23,0.95)] backdrop-blur-xl">
          {(
            [
              { id: "none", label: "Cena", icon: Eye },
              { id: "map", label: "Mapa", icon: Compass },
              { id: "characters", label: "Personagens", icon: Users },
              { id: "missions", label: "Missões", icon: Shield },
              { id: "inventory", label: `Provas (${saveData.evidenceIds.length})`, icon: Briefcase },
              { id: "investigation", label: "Decisões", icon: FileSearch },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = overlay === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  void gameAudio.unlock();
                  gameAudio.playSfx("click");
                  setActiveClue(null);
                  setOverlay(item.id);
                }}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition-all sm:px-4 ${
                  active
                    ? "bg-gradient-to-r from-[#0b3ba8] to-[#2563eb] text-white shadow-[0_0_20px_rgba(37,99,235,0.5)]"
                    : "text-blue-200/85 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modal de Diálogo Visual Novel em Tela Cheia */}
      {activeDialogueCharacter && (
        <DialogueModal
          character={activeDialogueCharacter}
          locationName={currentLocation.name}
          sceneBackgroundUrl={currentLocation.backgroundUrl}
          sceneAtmosphereClass={currentLocation.atmosphereClass}
          chapter={saveData.chapter}
          characterEngine={characterEngine}
          relationshipSystem={relationshipSystem}
          evidenceIds={saveData.evidenceIds}
          completedNodeIds={saveData.completedNodeIds}
          onChoiceSelected={handleChoiceSelected}
          onPresentEvidence={handlePresentEvidence}
          onClose={() => setActiveDialogueCharId(null)}
        />
      )}

      {/* Modal de Salvar / Carregar */}
      {showSavesModal && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#020612]/80 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Gerenciar salvamentos"
        >
          <div className="ai-enter-soft w-full max-w-lg rounded-3xl border border-blue-300/40 bg-[#08142a] p-6 text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <p className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-blue-300">
                  Persistência local
                </p>
                <h3 className="font-display text-lg font-extrabold text-white">
                  Salvar / Carregar progresso
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSavesModal(false)}
                className="cursor-pointer rounded-xl border border-white/15 p-1.5 text-blue-200 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {([1, 2, 3] as const).map((slotNum) => {
                const entry = saveSlots.find((s) => s.slot === slotNum);
                return (
                  <div
                    key={slotNum}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-300/25 bg-[#040b18]/65 px-4 py-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-white">Espaço {slotNum}</p>
                      <p className="text-blue-200/75">
                        {entry
                          ? `Cap. ${entry.chapter} · ${entry.discoveredCount}/7 contatos · ${entry.evidenceCount} provas`
                          : "Vazio"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveSlot(slotNum)}
                        className="cursor-pointer rounded-xl bg-[#0b3ba8] px-3 py-1.5 font-semibold text-white hover:bg-[#1d4ed8]"
                      >
                        Salvar
                      </button>
                      {entry && (
                        <button
                          type="button"
                          onClick={() => handleLoadSlot(entry)}
                          className="cursor-pointer rounded-xl border border-blue-300/35 px-3 py-1.5 font-semibold text-blue-100 hover:bg-white/10"
                        >
                          Carregar
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-blue-300/30 px-3 py-2 font-semibold text-blue-100 hover:bg-white/10"
                >
                  <Download className="h-3.5 w-3.5" />
                  Exportar JSON
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-blue-300/30 px-3 py-2 font-semibold text-blue-100 hover:bg-white/10"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Importar JSON
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImportJson(f);
                    e.target.value = "";
                  }}
                />
              </div>

              {!showResetConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowResetConfirm(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-500/40 px-3 py-2 font-semibold text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reiniciar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleResetGame()}
                  className="cursor-pointer rounded-xl bg-white px-3 py-2 font-bold text-[#0b3ba8]"
                >
                  Confirmar reinício
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast discreto */}
      {toast && (
        <div className="ai-toast-blue fixed right-5 top-20 z-[90] rounded-2xl border border-blue-300/50 bg-[#0b3ba8]/95 px-4 py-2.5 text-xs font-semibold text-white shadow-xl backdrop-blur-md">
          {toast}
        </div>
      )}
    </div>
  );
}
