import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Eye,
  FileText,
  Loader2,
  Music,
  PenLine,
  Play,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
} from "lucide-react";
import type {
  GenerationProfileId,
  HandoffMediaPayload,
  MusicTrackData,
  StudioLanguage,
} from "../types/studio";
import {
  type AudioMixState,
  type TrackSectionLabel,
  playTrackLive,
  renderMusicToWavBlob,
} from "../lib/audio";
import { downloadBlob, generateDocPdfBlob, getSafeFilename } from "../lib/pdf";
import { safeFetchJson } from "../lib/api";
import { findVoicePersona, speakWithPersona, stopAllSpeech } from "../data/voices";
import { findMusicVoice } from "../data/musicVoices";
import { MusicVoicePicker } from "./MusicVoicePicker";
import { VoicePicker } from "./VoicePicker";

interface MusicStudioProps {
  initialData?: MusicTrackData | null;
  onSaved: (track: MusicTrackData) => void;
  onOpenPdf: (blob: Blob, filename: string, title: string) => void;
  onSendToVideoEditor?: (payload: HandoffMediaPayload) => void;
  onSendToAudioStudio?: (payload: HandoffMediaPayload) => void;
}

const GENRES = [
  "Gospel",
  "Pentecostal",
  "Worship",
  "Pop",
  "Rock",
  "Sertanejo",
  "MPB",
  "Acústico",
  "Eletrônico",
  "Instrumental",
  "Coral",
  "Cinematográfico",
  "Infantil",
  "Lo-Fi Chill",
  "Trap / Rap",
  "Synthwave",
  "Bossa Nova Moderna",
  "Funk / Groove",
  "House / Deep",
  "Phonk / Energia",
  "Ambient / Meditação",
];

const MOODS = [
  "Inspirador",
  "Energético",
  "Calmo e Relaxante",
  "Épico",
  "Melancólico",
  "Alegre",
  "Misterioso",
  "Romântico",
];

const INSTRUMENTS = [
  "Synth Lead Futurista",
  "Piano Elétrico Rhodes",
  "Violão / Guitarra Limpa",
  "Cordas Cinematográficas",
  "Pad Espacial Profundo",
  "Sax / Metais Groove",
];

const STRUCTURES = [
  "Progressiva Longa (ideal 5–20 min)",
  "Padrão Pop (Verso / Refrão / Ponte)",
  "Cinematográfica em Atos",
  "Loop de Foco & Meditação",
];

const AMBIENCES = [
  "Limpo de Estúdio",
  "Reverberação Ampla (Cinema)",
  "Lo-Fi Analógico Quente",
  "Graves Potentes (Club)",
];

const KEYS = ["Automático", "C", "Dm", "Em", "F", "G", "Am", "Bm", "Bb", "Eb"];

const DURATION_PRESETS = [
  { label: "30s", seconds: 30 },
  { label: "1 min", seconds: 60 },
  { label: "2 min", seconds: 120 },
  { label: "3 min", seconds: 180 },
  { label: "5 min", seconds: 300 },
  { label: "10 min", seconds: 600 },
  { label: "15 min", seconds: 900 },
  { label: "20 min", seconds: 1200 },
];

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function MusicStudio({
  initialData,
  onSaved,
  onOpenPdf,
  onSendToVideoEditor,
  onSendToAudioStudio,
}: MusicStudioProps) {
  const [prompt, setPrompt] = useState("");
  const [customLyrics, setCustomLyrics] = useState("");
  const [genre, setGenre] = useState(GENRES[0]);
  const [mood, setMood] = useState(MOODS[0]);
  const [bpm, setBpm] = useState(112);
  const [durationSeconds, setDurationSeconds] = useState(180);
  const [mode, setMode] = useState<"vocal" | "instrumental" | "focus">("vocal");
  const [leadInstrument, setLeadInstrument] = useState(INSTRUMENTS[0]);
  const [structure, setStructure] = useState(STRUCTURES[0]);
  const [ambience, setAmbience] = useState(AMBIENCES[0]);
  const [musicalKeyPref, setMusicalKeyPref] = useState(KEYS[0]);
  const [rhymeStyle, setRhymeStyle] = useState("Rimas envolventes");
  const [language, setLanguage] = useState<StudioLanguage>("pt-BR");
  const [profile, setProfile] = useState<GenerationProfileId>("sol");

  const [loading, setLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState("");
  const [loadingLyrics, setLoadingLyrics] = useState(false);
  const [lyricsError, setLyricsError] = useState("");
  const [lyricsSuccess, setLyricsSuccess] = useState("");
  const [reRecordingVocal, setReRecordingVocal] = useState(false);
  const [previewingDraft, setPreviewingDraft] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [showVoiceLyrics, setShowVoiceLyrics] = useState(false);
  const [speakingLyrics, setSpeakingLyrics] = useState(false);
  const [musicVoiceId, setMusicVoiceId] = useState(initialData?.musicVoiceId ?? "mv-gospel");
  const [vocalVolume, setVocalVolume] = useState(1.15);
  const [voicePersonaId, setVoicePersonaId] = useState("f-adulta");
  const [voiceRate, setVoiceRate] = useState(0.96);
  const [voicePitch, setVoicePitch] = useState(1.04);
  const [browserVoiceUri, setBrowserVoiceUri] = useState("");
  const [exportingWav, setExportingWav] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [error, setError] = useState("");
  const [track, setTrack] = useState<MusicTrackData | null>(initialData ?? null);

  const [playing, setPlaying] = useState(false);
  const [activeStep, setActiveStep] = useState(-1);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [sectionLabel, setSectionLabel] = useState<TrackSectionLabel>("Intro");
  const [mix, setMix] = useState<AudioMixState>({
    chords: true,
    melody: true,
    bass: true,
    drums: true,
    vocals: true,
    vocalFx: true,
    vocalDouble: true,
  });
  const mixRef = useRef<AudioMixState>(mix);
  const [copied, setCopied] = useState("");
  const stopRef = useRef<(() => void) | null>(null);
  const draftStopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    mixRef.current = mix;
  }, [mix]);

  useEffect(() => {
    return () => {
      stopRef.current?.();
      draftStopRef.current?.();
      stopAllSpeech();
    };
  }, []);

  const handleToggleDraftPreview = () => {
    if (previewingDraft) {
      draftStopRef.current?.();
      draftStopRef.current = null;
      setPreviewingDraft(false);
      return;
    }
    stopRef.current?.();
    setPlaying(false);
    setPreviewingDraft(true);
    const mv = findMusicVoice(musicVoiceId);
    const previewTrack: MusicTrackData = {
      title: prompt.trim() || `Prévia ${genre}`,
      genre,
      mood,
      bpm,
      musicalKey: musicalKeyPref === "Automático" ? "C" : musicalKeyPref,
      mode,
      durationSeconds: 12,
      leadInstrument,
      musicVoiceId: mv.id,
      musicVoiceName: mv.name,
      synopsis: "Prévia rápida",
      lyrics: customLyrics.trim() || mv.sampleLine,
      chordProgression: ["C", "G", "Am", "F"],
      chordsFreq: [
        [261.63, 329.63, 392.0],
        [196.0, 246.94, 293.66],
        [220.0, 261.63, 329.63],
        [174.61, 220.0, 261.63],
      ],
      melody: [
        { freq: 523.25, step: 0, dur: 2 },
        { freq: 493.88, step: 4, dur: 2 },
        { freq: 440.0, step: 8, dur: 2 },
        { freq: 392.0, step: 12, dur: 2 },
      ],
      bass: [
        { freq: 130.81, step: 0, dur: 4 },
        { freq: 98.0, step: 4, dur: 4 },
        { freq: 110.0, step: 8, dur: 4 },
        { freq: 87.31, step: 12, dur: 4 },
      ],
      drums: {
        kick: [0, 4, 8, 12],
        snare: [4, 12],
        hihat: [0, 2, 4, 6, 8, 10, 12, 14],
      },
      productionNotes: "",
      externalPrompt: "",
      createdAt: new Date().toISOString(),
    };
    draftStopRef.current = playTrackLive(previewTrack, {
      startOffsetSec: 0,
      vocalVolume: 1,
      getMix: () => ({ chords: true, melody: true, bass: true, drums: mode !== "focus", vocals: false }),
      onTick: () => {},
      onEnd: () => setPreviewingDraft(false),
    });
  };

  const handleGenerateLyrics = async (applyToTrack = false) => {
    const mv = findMusicVoice(musicVoiceId);
    const seedText =
      prompt.trim() ||
      (applyToTrack ? track?.title : "") ||
      `Uma música ${genre} com clima ${mood}, interpretada no estilo ${mv.name}`;
    setLoadingLyrics(true);
    setLyricsError("");
    setLyricsSuccess("");
    setError("");
    try {
      const data = await safeFetchJson<{ title?: string; lyrics?: string }>("/api/ai/music-lyrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: seedText,
          genre,
          mood,
          vocalStyle: `${mv.name} — ${mv.lyricHint}`,
          rhymeStyle,
          language,
          profile,
        }),
      });
      const nextLyrics = String(data.lyrics || "").trim();
      if (!nextLyrics) {
        throw new Error("A IA não retornou uma letra. Tente novamente.");
      }
      setCustomLyrics(nextLyrics);
      if (mode === "instrumental") setMode("vocal");
      if (!prompt.trim() && data.title) {
        setPrompt(data.title);
      }
      setLyricsSuccess(`Letra criada para ${mv.name}! Você pode editar ou clicar em Gerar Música.`);
      if (applyToTrack && track) {
        const updated = { ...track, lyrics: nextLyrics };
        setTrack(updated);
        onSaved(updated);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao gerar letra com IA.";
      setLyricsError(msg);
      setError(msg);
    } finally {
      setLoadingLyrics(false);
    }
  };

  const synthesizeVocalTrack = async (lyricsText: string, selectedMusicVoiceId: string) => {
    const mv = findMusicVoice(selectedMusicVoiceId);
    const cleaned = lyricsText.trim().slice(0, 1800);
    if (!cleaned || cleaned.toLowerCase().includes("faixa instrumental")) {
      return null;
    }
    const langLabel =
      language === "en" ? "English" : language === "es" ? "Spanish" : "Brazilian Portuguese";
    const res = await safeFetchJson<{ audioBase64?: string; mimeType?: string }>("/api/ai/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      timeoutMs: 95000,
      body: JSON.stringify({
        text: cleaned,
        voice: mv.geminiVoice,
        style: `${mv.performanceStyle} Genre: ${genre}. Mood: ${mood}. Tempo: ${bpm} BPM. Performed natively in ${langLabel}.`,
        modelMode: "expressive",
        musicPerformance: true,
        language,
      }),
    });
    if (!res.audioBase64) return null;
    return {
      vocalAudioBase64: res.audioBase64,
      vocalAudioMime: res.mimeType || "audio/wav",
      musicVoiceId: mv.id,
      musicVoiceName: mv.name,
    };
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() && !customLyrics.trim()) {
      setError("Descreva o tema ou cole uma letra para criar a música.");
      return;
    }
    stopRef.current?.();
    setPlaying(false);
    setActiveStep(-1);
    setElapsedSec(0);
    setLoading(true);
    setLoadingStatus("Compondo batida e letra...");
    setError("");
    const mv = findMusicVoice(musicVoiceId);
    try {
      const data = await safeFetchJson<Omit<MusicTrackData, "id">>("/api/ai/music", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: prompt.trim(),
          customLyrics: customLyrics.trim(),
          genre,
          mood,
          bpm,
          durationSeconds,
          mode,
          vocalStyle: `${mv.name} — ${mv.lyricHint}`,
          leadInstrument,
          structure,
          ambience,
          musicalKeyPref,
          language,
          profile,
        }),
      });
      const finalLyrics = customLyrics.trim() || data.lyrics;
      let vocalPatch: Partial<MusicTrackData> = {};
      if (mode === "vocal" && finalLyrics) {
        setLoadingStatus(`Gravando vocal de ${mv.name}...`);
        try {
          const v = await synthesizeVocalTrack(finalLyrics, musicVoiceId);
          if (v) vocalPatch = v;
        } catch {
          // If vocal TTS temporarily fails, still deliver the generated track and let user retry voice
          setError("A batida e a letra foram criadas, mas a gravação da voz falhou agora. Clique em 'Regravar voz' abaixo.");
        }
      }
      const item: MusicTrackData = {
        ...data,
        ...vocalPatch,
        id: `music-${Date.now()}`,
        lyrics: finalLyrics,
      };
      setTrack(item);
      setMix((prev) => ({ ...prev, vocals: true }));
      onSaved(item);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao conectar com a IA.");
    } finally {
      setLoading(false);
      setLoadingStatus("");
    }
  };

  const handleRerecordVocal = async () => {
    if (!track || reRecordingVocal) return;
    setReRecordingVocal(true);
    setError("");
    try {
      const v = await synthesizeVocalTrack(track.lyrics, musicVoiceId);
      if (!v) {
        setError("Escreva ou gere uma letra antes de gravar a voz.");
        return;
      }
      const updated: MusicTrackData = { ...track, ...v, mode: "vocal" };
      setTrack(updated);
      setMix((prev) => ({ ...prev, vocals: true }));
      onSaved(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao gravar voz neural.");
    } finally {
      setReRecordingVocal(false);
    }
  };

  const startPlaybackAt = (offsetSec: number) => {
    if (!track) return;
    stopRef.current?.();
    setPlaying(true);
    stopRef.current = playTrackLive(track, {
      startOffsetSec: offsetSec,
      vocalVolume,
      getMix: () => mixRef.current,
      onTick: (step, sec, section) => {
        setActiveStep(step);
        setElapsedSec(sec);
        setSectionLabel(section);
      },
      onEnd: () => {
        setPlaying(false);
        setActiveStep(-1);
        setElapsedSec(0);
      },
    });
  };

  const handleTogglePlay = () => {
    if (!track) return;
    if (playing) {
      stopRef.current?.();
      stopRef.current = null;
      setPlaying(false);
      setActiveStep(-1);
      return;
    }
    startPlaybackAt(elapsedSec >= track.durationSeconds - 1 ? 0 : elapsedSec);
  };

  const handleDownloadWav = async () => {
    if (!track || exportingWav) return;
    setExportingWav(true);
    setExportPct(0);
    setError("");
    try {
      const blob = await renderMusicToWavBlob(
        track,
        mixRef.current,
        (pct) => setExportPct(pct),
        vocalVolume
      );
      downloadBlob(blob, getSafeFilename(track.title, "wav"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao exportar áudio WAV.");
    } finally {
      setExportingWav(false);
      setExportPct(0);
    }
  };

  const buildSheetPdf = () => {
    if (!track) return null;
    return generateDocPdfBlob(
      {
        tool: "music",
        title: track.title,
        summary: `${track.genre} · ${track.mood} · ${track.bpm} BPM · ${formatDuration(track.durationSeconds)} · Tom: ${track.musicalKey}`,
        sections: [
          {
            heading: "Ficha de Produção",
            content: `Progressão: ${track.chordProgression.join(" — ")}\nInstrumento: ${track.leadInstrument || leadInstrument}\nVocal: ${track.musicVoiceName || track.vocalStyle || findMusicVoice(musicVoiceId).name}\nAmbiência: ${track.ambience || ambience}\nEstrutura: ${track.structure || structure}\n\n${track.productionNotes}`,
          },
          {
            heading: "Letra Completa",
            content: track.lyrics,
          },
          {
            heading: "Prompt para Geradores Externos (Lyria / Suno / Udio)",
            content: track.externalPrompt,
          },
        ],
        readyToCopy: track.lyrics,
        nextSteps: [
          "Reproduza a música completa (batida + voz neural) no estúdio e ajuste o volume/mute de cada canal.",
          "Baixe o arquivo .WAV completo ou copie o prompt externo para versões cantadas em Lyria 4 / Suno / Udio.",
        ],
        createdAt: track.createdAt,
      },
      "MÚSICA IA · ATÉ 20 MIN"
    );
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      window.setTimeout(() => setCopied(""), 1600);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleGenerate}
        className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--card)]"
      >
        {/* Fresh Studio Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] bg-[var(--muted)]/45 px-6 py-5 sm:px-7">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)]">
              <Music className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--foreground)]">
                Estúdio de Música com IA
              </h2>
              <p className="text-xs text-[var(--muted-foreground)]">
                14 perfis vocais originais (Gospel, Coral, Worship, Pentecostal, Pop e Acústico) · Mixagem + exportação .WAV
              </p>
            </div>
          </div>
          <span className="font-mono-tech rounded-full border border-[var(--primary)]/25 bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--primary)]">
            Máx: 20:00 · Ilimitado
          </span>
        </div>

        <div className="space-y-6 p-6 sm:p-7">
          {/* Theme + Lyrics split workspace */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="music-prompt" className="block text-sm font-semibold text-[var(--foreground)]">
                  Tema e atmosfera da música
                </label>
                <button
                  type="button"
                  disabled={enhancing || !prompt.trim()}
                  onClick={async () => {
                    setEnhancing(true);
                    setError("");
                    try {
                      const data = await safeFetchJson<{ enhanced: string }>("/api/ai/enhance", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ text: prompt.trim(), tool: "música e composição", language }),
                      });
                      if (data.enhanced) setPrompt(data.enhanced);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Erro ao aprimorar tema.");
                    } finally {
                      setEnhancing(false);
                    }
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--primary)] bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold text-[var(--primary)] hover:opacity-90 disabled:opacity-50"
                >
                  {enhancing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                  {enhancing ? "Aprimorando..." : "Aprimorar com IA"}
                </button>
              </div>
              <textarea
                id="music-prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={5}
                placeholder="Ex: Música futurista e emocionante sobre conquistar sonhos na era digital, com virada épica no refrão..."
                className="w-full rounded-2xl border border-[var(--input)] bg-[var(--background)] px-4 py-3 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--primary)] focus:outline-none"
              />

              {/* Duration up to 20 minutes */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/60 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--foreground)]">
                    Duração da faixa
                  </span>
                  <span className="font-mono-tech text-base font-bold text-[var(--primary)]">
                    {formatDuration(durationSeconds)}
                    {durationSeconds === 1200 ? " (20 min)" : ""}
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={1200}
                  step={15}
                  value={durationSeconds}
                  onChange={(e) => setDurationSeconds(Number(e.target.value))}
                  aria-label="Duração da faixa em segundos"
                  className="mt-3 w-full accent-[var(--primary)]"
                />
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {DURATION_PRESETS.map((preset) => (
                    <button
                      key={preset.seconds}
                      type="button"
                      onClick={() => setDurationSeconds(preset.seconds)}
                      className={`cursor-pointer rounded-full border px-2.5 py-1 font-mono-tech text-[11px] font-medium transition-colors ${
                        durationSeconds === preset.seconds
                          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                          : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:border-[var(--primary)]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Dedicated Editable Lyrics Area + AI Button */}
            <div className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                <div className="flex items-center gap-2">
                  <PenLine className="h-4 w-4 text-[var(--primary)]" />
                  <label htmlFor="music-lyrics" className="text-sm font-semibold text-[var(--foreground)]">
                    Letra da música (opcional ou editável)
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={rhymeStyle}
                    onChange={(e) => setRhymeStyle(e.target.value)}
                    aria-label="Estilo de rima"
                    className="rounded-lg border border-[var(--input)] bg-[var(--card)] px-2.5 py-1 text-xs text-[var(--foreground)]"
                  >
                    <option value="Rimas envolventes">Rimas envolventes</option>
                    <option value="Poética e metafórica">Poética e metafórica</option>
                    <option value="Direta e chiclete (Hit)">Direta / Hit</option>
                    <option value="Storytelling emocional">Storytelling</option>
                    <option value="Versos livres modernos">Versos livres</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleGenerateLyrics(false)}
                    disabled={loadingLyrics}
                    className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--primary)] transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    {loadingLyrics ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Escrevendo...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        Criar Letra com IA
                      </>
                    )}
                  </button>
                  {customLyrics && (
                    <button
                      type="button"
                      onClick={() => setCustomLyrics("")}
                      aria-label="Limpar letra"
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] text-[var(--muted-foreground)] hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              {lyricsError && (
                <p className="mt-2 rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                  {lyricsError}
                </p>
              )}
              {lyricsSuccess && !lyricsError && (
                <p className="mt-2 rounded-lg border border-emerald-300/60 bg-emerald-50/70 px-3 py-1.5 text-xs text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {lyricsSuccess}
                </p>
              )}
              <textarea
                id="music-lyrics"
                value={customLyrics}
                onChange={(e) => setCustomLyrics(e.target.value)}
                rows={8}
                placeholder={`Cole aqui sua própria letra ou clique em "Criar Letra com IA" acima.\n\n[Verso 1]\n...\n[Refrão]\n...`}
                className="mt-3 flex-1 resize-y rounded-xl bg-[var(--muted)]/40 p-3.5 text-sm leading-relaxed text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30"
              />
            </div>
          </div>

          {/* Rich musical controls */}
          <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--muted)]/30 p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--foreground)]">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--primary)]" />
              Ajustes musicais avançados
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--foreground)]">Gênero</label>
                <select
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                >
                  {GENRES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--foreground)]">Clima / Energia</label>
                <select
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                >
                  {MOODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--foreground)]">Modo</label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as "vocal" | "instrumental" | "focus")}
                  className="mt-1.5 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                >
                  <option value="vocal">Com Letra + Instrumental</option>
                  <option value="instrumental">Apenas Instrumental</option>
                  <option value="focus">Trilha de Foco / Meditação</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--foreground)]">Tom musical</label>
                <select
                  value={musicalKeyPref}
                  onChange={(e) => setMusicalKeyPref(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                >
                  {KEYS.map((k) => (
                    <option key={k} value={k}>
                      {k === "Automático" ? "Automático (melhor para o clima)" : `Tom ${k}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--foreground)]">Instrumento destaque</label>
                <select
                  value={leadInstrument}
                  onChange={(e) => setLeadInstrument(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                >
                  {INSTRUMENTS.map((ins) => (
                    <option key={ins} value={ins}>
                      {ins}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--foreground)]">Estrutura</label>
                <select
                  value={structure}
                  onChange={(e) => setStructure(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                >
                  {STRUCTURES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--foreground)]">Ambiência / Mixagem</label>
                <select
                  value={ambience}
                  onChange={(e) => setAmbience(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                >
                  {AMBIENCES.map((am) => (
                    <option key={am} value={am}>
                      {am}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="flex justify-between text-xs font-semibold text-[var(--foreground)]">
                  <span>Andamento (BPM)</span>
                  <span className="font-mono-tech text-[var(--primary)]">{bpm}</span>
                </label>
                <input
                  type="range"
                  min={60}
                  max={180}
                  value={bpm}
                  onChange={(e) => setBpm(Number(e.target.value))}
                  className="mt-2.5 w-full accent-[var(--primary)]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--foreground)]">Idioma</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as StudioLanguage)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                >
                  <option value="pt-BR">Português (BR)</option>
                  <option value="en">Inglês</option>
                  <option value="es">Espanhol</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--foreground)]">
                  Estilo criativo da IA
                </label>
                <select
                  value={profile}
                  onChange={(e) => setProfile(e.target.value as GenerationProfileId)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                >
                  <option value="sol">Sol — Emotivo & Marcante</option>
                  <option value="luna">Luna — Minimalista & Atmosférico</option>
                  <option value="gemini">Gemini Cinema (Épico)</option>
                  <option value="editorial">Editorial Poético</option>
                  <option value="impacto">Alta Energia / Hit</option>
                </select>
              </div>
            </div>
          </div>

          {mode === "vocal" && (
            <MusicVoicePicker
              selectedId={musicVoiceId}
              onSelect={setMusicVoiceId}
              language={language}
              label="Escolha o perfil vocal original (14 categorias)"
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleDraftPreview}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--primary)] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--primary)] hover:opacity-90"
              >
                {previewingDraft ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {previewingDraft ? "Parar Prévia da Base" : "Ouvir Prévia Antes de Gerar"}
              </button>
              <p className="text-xs text-[var(--muted-foreground)]">
                {mode === "vocal"
                  ? "Gera batida + letra + vocal sintético original no .WAV."
                  : "Modo instrumental: gera base completa em WAV estéreo."}
              </p>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="ai-btn-glow inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-7 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {loadingStatus || `Compondo faixa de ${formatDuration(durationSeconds)}...`}
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {mode === "vocal"
                    ? `Gerar Música com Vocal (${formatDuration(durationSeconds)})`
                    : `Gerar Instrumental (${formatDuration(durationSeconds)})`}
                </>
              )}
            </button>
          </div>

          {error && (
            <p className="rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </p>
          )}
        </div>
      </form>

      {track && (
        <div className="space-y-6 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
            <div>
              <p className="font-mono-tech text-xs text-[var(--primary)]">
                {track.genre} · {formatDuration(track.durationSeconds)} · {track.bpm} BPM · Tom {track.musicalKey}
                {track.musicVoiceName ? ` · Vocal: ${track.musicVoiceName}` : ""}
              </p>
              <h3 className="mt-1 font-display text-2xl font-bold text-[var(--foreground)]">
                {track.title}
              </h3>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">{track.synopsis}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="ai-btn-glow inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-5 py-2.5 text-xs font-semibold text-white"
              >
                {playing ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? "Parar" : track.vocalAudioBase64 ? "Ouvir Música Completa" : "Ouvir Faixa"}
              </button>
              <button
                type="button"
                onClick={handleRerecordVocal}
                disabled={reRecordingVocal}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--ai-cyan)] bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--primary)] disabled:opacity-60"
              >
                {reRecordingVocal ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {reRecordingVocal
                  ? "Gravando voz..."
                  : track.vocalAudioBase64
                  ? "Trocar / Regravar Voz"
                  : "Adicionar Voz na Faixa"}
              </button>
              <button
                type="button"
                onClick={handleDownloadWav}
                disabled={exportingWav}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] px-4 py-2.5 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--muted)] disabled:opacity-60"
              >
                {exportingWav ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    WAV {exportPct}%
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" />
                    Baixar .WAV
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  const blob = buildSheetPdf();
                  if (blob) onOpenPdf(blob, getSafeFilename(track.title, "pdf"), track.title);
                }}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-[var(--primary)] bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--primary)]"
              >
                <Eye className="h-3.5 w-3.5" />
                Ver PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  const blob = buildSheetPdf();
                  if (blob) downloadBlob(blob, getSafeFilename(track.title, "pdf"));
                }}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] px-4 py-2.5 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--muted)]"
              >
                <Download className="h-3.5 w-3.5" />
                Baixar PDF
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadBlob(
                    new Blob(
                      [
                        `${track.title}\n${track.genre} · ${track.mood} · ${track.bpm} BPM · ${formatDuration(track.durationSeconds)} · Tom: ${track.musicalKey}\nAcordes: ${track.chordProgression.join(" - ")}\n\n${track.lyrics}\n\n--- Prompt Lyria / Suno / Udio ---\n${track.externalPrompt}`,
                      ],
                      { type: "text/plain;charset=utf-8" }
                    ),
                    getSafeFilename(track.title, "txt")
                  )
                }
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] px-4 py-2.5 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--muted)]"
              >
                <FileText className="h-3.5 w-3.5" />
                Letra .TXT
              </button>
              {onSendToVideoEditor && (
                <button
                  type="button"
                  onClick={async () => {
                    const blob = await renderMusicToWavBlob(track, mixRef.current, () => {}, vocalVolume);
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === "string") {
                        onSendToVideoEditor({
                          id: `handoff-music-${Date.now()}`,
                          title: track.title,
                          mediaType: "audio",
                          dataUrl: reader.result,
                          target: "video_editor",
                        });
                      }
                    };
                    reader.readAsDataURL(blob);
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-[#0b3ba8] bg-[#dfeefd] px-4 py-2.5 text-xs font-semibold text-[#0b3ba8] hover:bg-[#cfe5fb]"
                >
                  Enviar ao Estúdio de Vídeo
                </button>
              )}
              {onSendToAudioStudio && (
                <button
                  type="button"
                  onClick={async () => {
                    const blob = await renderMusicToWavBlob(track, mixRef.current, () => {}, vocalVolume);
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === "string") {
                        onSendToAudioStudio({
                          id: `handoff-audio-${Date.now()}`,
                          title: track.title,
                          mediaType: "audio",
                          dataUrl: reader.result,
                          target: "audio_studio",
                        });
                      }
                    };
                    reader.readAsDataURL(blob);
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] bg-white px-4 py-2.5 text-xs font-semibold text-[#081120] hover:bg-[#f4f8fd]"
                >
                  Abrir no Estúdio de Áudio
                </button>
              )}
            </div>
          </div>

          {/* Live timeline scrubber + section indicator + stem toggles */}
          <div className="space-y-4 rounded-2xl bg-[var(--muted)]/55 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="font-mono-tech text-xs font-bold text-[var(--foreground)]">
                  {formatDuration(elapsedSec)}
                </span>
                <span className="text-xs text-[var(--muted-foreground)]">/</span>
                <span className="font-mono-tech text-xs text-[var(--muted-foreground)]">
                  {formatDuration(track.durationSeconds)}
                </span>
                <span className="rounded-md bg-[var(--accent)] px-2 py-0.5 text-[11px] font-semibold text-[var(--primary)]">
                  {sectionLabel}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ["vocals", "Voz"],
                    ["vocalFx", "Reverb/Delay"],
                    ["vocalDouble", "Dobra Vocal"],
                    ["chords", "Acordes"],
                    ["melody", "Melodia"],
                    ["bass", "Baixo"],
                    ["drums", "Bateria"],
                  ] as const
                ).map(([key, label]) => {
                  const isVocalKey = key === "vocals" || key === "vocalFx" || key === "vocalDouble";
                  const enabled = isVocalKey ? mix[key] !== false : Boolean(mix[key]);
                  const hasStem = !isVocalKey || Boolean(track.vocalAudioBase64);
                  if (!hasStem) return null;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        setMix((prev) => ({
                          ...prev,
                          [key]: isVocalKey ? prev[key] === false : !prev[key],
                        }))
                      }
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        enabled
                          ? key === "vocals"
                            ? "border-[var(--ai-cyan)] bg-[var(--ai-cyan)] text-slate-950"
                            : "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                          : "border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] line-through"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
                {track.vocalAudioBase64 && (
                  <label className="ml-2 inline-flex items-center gap-1.5 text-[11px] text-[var(--muted-foreground)]">
                    <span>Vol. Voz</span>
                    <input
                      type="range"
                      min={0.3}
                      max={1.7}
                      step={0.05}
                      value={vocalVolume}
                      onChange={(e) => setVocalVolume(Number(e.target.value))}
                      className="w-16 accent-blue-500"
                    />
                  </label>
                )}
              </div>
            </div>

            <input
              type="range"
              min={0}
              max={track.durationSeconds}
              value={elapsedSec}
              onChange={(e) => {
                const next = Number(e.target.value);
                setElapsedSec(next);
                if (playing) startPlaybackAt(next);
              }}
              aria-label="Linha do tempo da música"
              className="w-full accent-[var(--primary)]"
            />

            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-[var(--muted-foreground)]">
                <span>Sequenciador da batida (16 passos)</span>
                <span className="font-mono-tech">{track.chordProgression.join(" · ")}</span>
              </div>
              <div className="grid grid-cols-[repeat(16,minmax(0,1fr))] gap-1">
                {Array.from({ length: 16 }).map((_, idx) => {
                  const hasKick = track.drums.kick.includes(idx);
                  const hasSnare = track.drums.snare.includes(idx);
                  const isNow = activeStep === idx;
                  return (
                    <div
                      key={idx}
                      className={`h-8 rounded-md transition-colors ${
                        isNow
                          ? "bg-[var(--primary)]"
                          : hasKick
                          ? "bg-[var(--primary)]/35"
                          : hasSnare
                          ? "bg-[var(--brand-metal)]/40"
                          : "bg-[var(--card)]"
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Editable lyrics directly on the generated track */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-display text-sm font-bold text-[var(--foreground)]">
                  Letra da Faixa (editável)
                </h4>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleGenerateLyrics(true)}
                    disabled={loadingLyrics}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-[var(--primary)]"
                  >
                    {loadingLyrics ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3" />
                    )}
                    Nova letra IA
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowVoiceLyrics((v) => !v)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                      showVoiceLyrics
                        ? "ai-btn-glow text-white"
                        : "border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:border-[var(--ai-cyan)]"
                    }`}
                  >
                    Vozes
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (speakingLyrics) {
                        stopAllSpeech();
                        setSpeakingLyrics(false);
                        return;
                      }
                      void speakWithPersona({
                        text: track.lyrics,
                        persona: findVoicePersona(voicePersonaId),
                        language,
                        rateOverride: voiceRate,
                        pitchOverride: voicePitch,
                        explicitVoiceUri: browserVoiceUri || undefined,
                        onStart: () => setSpeakingLyrics(true),
                        onEnd: () => setSpeakingLyrics(false),
                        onError: () => setSpeakingLyrics(false),
                      });
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--primary)] bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-[var(--primary)]"
                  >
                    {speakingLyrics ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    {speakingLyrics ? "Parar" : "Ouvir leitura"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(track.lyrics, "lyrics")}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--primary)]"
                  >
                    {copied === "lyrics" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied === "lyrics" ? "Copiado" : "Copiar"}
                  </button>
                </div>
              </div>
              {showVoiceLyrics && (
                <div className="mt-3">
                  <VoicePicker
                    compact
                    label="Escolha a voz para narrar a letra"
                    selectedId={voicePersonaId}
                    onSelect={setVoicePersonaId}
                    language={language}
                    rate={voiceRate}
                    pitch={voicePitch}
                    onRateChange={setVoiceRate}
                    onPitchChange={setVoicePitch}
                    browserVoiceUri={browserVoiceUri}
                    onBrowserVoiceChange={setBrowserVoiceUri}
                  />
                </div>
              )}
              <textarea
                value={track.lyrics}
                onChange={(e) => {
                  setTrack({ ...track, lyrics: e.target.value });
                }}
                onBlur={() => onSaved(track)}
                rows={12}
                aria-label="Editar letra da faixa"
                className="mt-3 w-full resize-y rounded-xl bg-[var(--muted)]/45 p-3.5 font-sans text-sm leading-relaxed text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30"
              />
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl bg-[var(--muted)]/60 p-5">
                <h4 className="font-display text-sm font-bold text-[var(--foreground)]">
                  Produção Musical
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
                  {track.productionNotes}
                </p>
                <div className="mt-3 flex flex-wrap gap-2 font-mono-tech text-[11px] text-[var(--foreground)]">
                  <span>{track.leadInstrument || leadInstrument}</span>
                  <span>·</span>
                  <span>{track.musicVoiceName || track.vocalStyle || findMusicVoice(musicVoiceId).name}</span>
                  <span>·</span>
                  <span>{track.ambience || ambience}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-5">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-sm font-bold text-[var(--foreground)]">
                    Prompt para Lyria / Suno / Udio
                  </h4>
                  <button
                    type="button"
                    onClick={() => handleCopy(track.externalPrompt, "ext")}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--primary)]"
                  >
                    {copied === "ext" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied === "ext" ? "Copiado" : "Copiar"}
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--muted-foreground)]">
                  {track.externalPrompt}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
