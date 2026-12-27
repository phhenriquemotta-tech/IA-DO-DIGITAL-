import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Mic2, Play, Square } from "lucide-react";
import {
  MUSIC_VOICES,
  MUSIC_VOICE_CATEGORIES,
  findMusicVoice,
  type MusicVoiceCategory,
} from "../data/musicVoices";

interface MusicVoicePickerProps {
  selectedId: string;
  onSelect: (id: string) => void;
  language?: string;
  label?: string;
}

const previewCache = new Map<string, string>();

export function MusicVoicePicker({
  selectedId,
  onSelect,
  language = "pt-BR",
  label = "Biblioteca de Vozes Musicais (14 perfis sintéticos originais)",
}: MusicVoicePickerProps) {
  const [cat, setCat] = useState<"all" | MusicVoiceCategory>("all");
  const [playingId, setPlayingId] = useState("");
  const [loadingId, setLoadingId] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const stopPreview = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setPlayingId("");
    setLoadingId("");
  };

  useEffect(() => {
    return () => stopPreview();
  }, []);

  const visible = useMemo(
    () => (cat === "all" ? MUSIC_VOICES : MUSIC_VOICES.filter((v) => v.category === cat)),
    [cat],
  );
  const selected = findMusicVoice(selectedId);

  const handlePreview = async (id: string) => {
    if (playingId === id || loadingId === id) {
      stopPreview();
      return;
    }
    stopPreview();
    const voice = findMusicVoice(id);
    const cacheKey = `${voice.id}|${language}|${voice.sampleLine}`;
    const playUrl = (dataUrl: string) => {
      const a = new Audio(dataUrl);
      audioRef.current = a;
      a.onplay = () => {
        setLoadingId("");
        setPlayingId(id);
      };
      a.onended = () => {
        setPlayingId("");
        audioRef.current = null;
      };
      a.onerror = () => {
        setPlayingId("");
        setLoadingId("");
        audioRef.current = null;
      };
      a.play().catch(() => {
        setPlayingId("");
        setLoadingId("");
      });
    };

    const cached = previewCache.get(cacheKey);
    if (cached) {
      playUrl(cached);
      return;
    }

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoadingId(id);
    try {
      const langLabel =
        language === "en" ? "English" : language === "es" ? "Spanish" : "Brazilian Portuguese";
      const res = await fetch("/api/ai/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: voice.sampleLine,
          voice: voice.geminiVoice,
          style: `${voice.performanceStyle} Performed natively in ${langLabel}.`,
          modelMode: "expressive",
          language,
        }),
        signal: ctrl.signal,
      });
      const json = (await res.json()) as { audioBase64?: string; mimeType?: string };
      if (!res.ok || !json.audioBase64) throw new Error("Falha ao carregar prévia.");
      const dataUrl = `data:${json.mimeType || "audio/wav"};base64,${json.audioBase64}`;
      previewCache.set(cacheKey, dataUrl);
      playUrl(dataUrl);
    } catch {
      setLoadingId("");
      setPlayingId("");
    } finally {
      if (abortRef.current === ctrl) abortRef.current = null;
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--primary)]/30 bg-[var(--muted)]/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Mic2 className="h-4 w-4 text-[var(--ai-cyan)]" />
          <span className="text-xs font-bold text-[var(--foreground)]">{label}</span>
          <span className="font-mono-tech text-[11px] text-[var(--ai-cyan)]">
            · {selected.name} ({selected.geminiVoice})
          </span>
        </div>

        <button
          type="button"
          onClick={() => handlePreview(selected.id)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--primary)] bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold text-[var(--primary)]"
        >
          {loadingId === selected.id ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin" />
              Carregando...
            </>
          ) : playingId === selected.id ? (
            <>
              <Square className="h-3 w-3" />
              Parar voz
            </>
          ) : (
            <>
              <Play className="h-3 w-3" />
              Ouvir prévia da voz
            </>
          )}
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(["all", "masculina", "feminina", "especial"] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setCat(key)}
            className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
              cat === key
                ? "ai-btn-glow text-white"
                : "border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            {MUSIC_VOICE_CATEGORIES[key]}
          </button>
        ))}
      </div>

      <div className="grid max-h-64 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((v) => {
          const active = v.id === selectedId;
          const isPlay = playingId === v.id;
          const isLoad = loadingId === v.id;
          return (
            <div
              key={v.id}
              onClick={() => onSelect(v.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(v.id);
                }
              }}
              className={`flex cursor-pointer flex-col justify-between rounded-xl border p-2.5 text-left transition-all ${
                active
                  ? "border-[var(--ai-cyan)] bg-[var(--accent)]"
                  : "border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display text-xs font-bold leading-tight text-[var(--foreground)]">
                    {v.name}
                  </p>
                  <p className="mt-0.5 font-mono-tech text-[10px] text-[var(--ai-cyan)]">
                    {v.genreHint}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={isPlay ? `Parar ${v.name}` : `Ouvir ${v.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePreview(v.id);
                  }}
                  className={`flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border ${
                    isPlay
                      ? "border-[var(--ai-cyan)] bg-[var(--ai-cyan)] text-slate-950"
                      : "border-[var(--border)] bg-[var(--muted)] text-[var(--foreground)] hover:border-[var(--ai-cyan)]"
                  }`}
                >
                  {isLoad ? (
                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                  ) : isPlay ? (
                    <Square className="h-2.5 w-2.5" />
                  ) : (
                    <Play className="h-2.5 w-2.5" />
                  )}
                </button>
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--muted-foreground)]">
                {v.description}
              </p>
            </div>
          );
        })}
      </div>

      <p className="text-[10px] leading-snug text-[var(--muted-foreground)]">
        Todas as vozes musicais são perfis vocais sintéticos originais (sem imitar artistas reais sem autorização) e entram na reprodução e no download .WAV.
      </p>
    </div>
  );
}
