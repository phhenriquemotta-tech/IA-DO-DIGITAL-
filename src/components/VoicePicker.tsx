import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Loader2, Play, ShieldCheck, Square, Upload, Volume2, X } from "lucide-react";
import {
  VOICE_ACCENTS,
  VOICE_CATEGORY_LABELS,
  VOICE_EMOTIONS,
  VOICE_PERSONAS,
  downloadVoiceWav,
  findVoicePersona,
  getInstalledVoicesForLang,
  speakWithPersona,
  stopAllSpeech,
  type VoiceCategory,
} from "../data/voices";

interface VoicePickerProps {
  selectedId: string;
  onSelect: (id: string) => void;
  language?: string;
  rate: number;
  pitch: number;
  onRateChange: (rate: number) => void;
  onPitchChange: (pitch: number) => void;
  browserVoiceUri: string;
  onBrowserVoiceChange: (uri: string) => void;
  accent?: string;
  onAccentChange?: (accent: string) => void;
  emotion?: string;
  onEmotionChange?: (emotion: string) => void;
  customVoiceUrl?: string;
  onCustomVoiceChange?: (url: string, label?: string) => void;
  compact?: boolean;
  label?: string;
}

export function VoicePicker({
  selectedId,
  onSelect,
  language = "pt-BR",
  rate,
  pitch,
  onRateChange,
  onPitchChange,
  browserVoiceUri,
  onBrowserVoiceChange,
  accent = "neutro",
  onAccentChange,
  emotion = "natural",
  onEmotionChange,
  customVoiceUrl = "",
  onCustomVoiceChange,
  compact = false,
  label = "Escolha a voz neural (28 perfis de estúdio)",
}: VoicePickerProps) {
  const [category, setCategory] = useState<"all" | VoiceCategory>("all");
  const [previewId, setPreviewId] = useState("");
  const [loadingId, setLoadingId] = useState("");
  const [lastPreviewWav, setLastPreviewWav] = useState<{ id: string; url: string; name: string } | null>(null);
  const [installedVoices, setInstalledVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceAuthConsent, setVoiceAuthConsent] = useState(false);
  const [customVoiceName, setCustomVoiceName] = useState("");
  const customAudioRef = useRef<HTMLAudioElement | null>(null);
  const customFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const load = () => {
      const langTag = language === "en" ? "en-US" : language === "es" ? "es-ES" : "pt-BR";
      setInstalledVoices(getInstalledVoicesForLang(langTag));
    };
    load();
    window.speechSynthesis.addEventListener?.("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", load);
    };
  }, [language]);

  useEffect(() => {
    return () => {
      stopAllSpeech();
      if (customAudioRef.current) {
        customAudioRef.current.pause();
        customAudioRef.current = null;
      }
    };
  }, []);

  const visibleVoices = useMemo(
    () =>
      category === "all"
        ? VOICE_PERSONAS
        : VOICE_PERSONAS.filter((v) => v.category === category),
    [category],
  );

  const selectedPersona = findVoicePersona(selectedId);

  const handleChoose = (id: string) => {
    const persona = findVoicePersona(id);
    onSelect(id);
    onRateChange(persona.rate);
    onPitchChange(persona.pitch);
  };

  const handlePreview = (id: string) => {
    if (previewId === id || loadingId === id) {
      stopAllSpeech();
      setPreviewId("");
      setLoadingId("");
      return;
    }
    const persona = findVoicePersona(id);
    setPreviewId("");
    setLoadingId(id);
    void speakWithPersona({
      text: persona.sampleLine,
      persona,
      language,
      accent,
      emotion,
      rateOverride: id === selectedId ? rate : persona.rate,
      pitchOverride: id === selectedId ? pitch : persona.pitch,
      explicitVoiceUri: browserVoiceUri || undefined,
      onLoading: (isLoading) => {
        setLoadingId(isLoading ? id : "");
      },
      onAudioReady: (dataUrl) => {
        setLastPreviewWav({ id, url: dataUrl, name: persona.id });
      },
      onStart: () => {
        setLoadingId("");
        setPreviewId(id);
      },
      onEnd: () => {
        setLoadingId("");
        setPreviewId("");
      },
      onError: () => {
        setLoadingId("");
        setPreviewId("");
      },
    });
  };

  const handleCustomAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !voiceAuthConsent) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (dataUrl) {
        setCustomVoiceName(file.name);
        onCustomVoiceChange?.(dataUrl, file.name);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const categories: Array<"all" | VoiceCategory> = [
    "all",
    "masculina",
    "feminina",
    "personagem",
    "estilo",
  ];

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--muted)]/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Volume2 className="h-4 w-4 text-[var(--ai-cyan)]" />
          <span className="text-xs font-bold text-[var(--foreground)]">{label}</span>
          <span className="font-mono-tech text-[11px] text-[var(--ai-cyan)]">
            · {selectedPersona.name} ({selectedPersona.geminiVoice})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lastPreviewWav && (
            <button
              type="button"
              onClick={() => downloadVoiceWav(lastPreviewWav.url, `previa-${lastPreviewWav.name}.wav`)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1 text-[11px] font-medium text-[var(--foreground)] hover:border-[var(--ai-cyan)]"
            >
              <Download className="h-3 w-3" />
              Baixar WAV
            </button>
          )}
          <button
            type="button"
            onClick={() => handlePreview(selectedPersona.id)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--primary)] bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold text-[var(--primary)] hover:opacity-90"
          >
            {loadingId === selectedPersona.id ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin" />
                Gerando voz...
              </>
            ) : previewId === selectedPersona.id ? (
              <>
                <Square className="h-3 w-3" />
                Parar prévia
              </>
            ) : (
              <>
                <Play className="h-3 w-3" />
                Ouvir prévia
              </>
            )}
          </button>
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
              category === cat
                ? "ai-btn-glow text-white"
                : "border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            {VOICE_CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {/* Selectable voice cards */}
      <div
        className={`grid gap-2 overflow-y-auto pr-1 ${
          compact
            ? "max-h-48 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
            : "max-h-72 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        }`}
      >
        {visibleVoices.map((v) => {
          const active = v.id === selectedId;
          const isPlayingThis = previewId === v.id;
          const isLoadingThis = loadingId === v.id;
          return (
            <div
              key={v.id}
              onClick={() => handleChoose(v.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleChoose(v.id);
                }
              }}
              className={`flex cursor-pointer flex-col justify-between rounded-xl border p-2.5 text-left transition-all ${
                active
                  ? "border-[var(--ai-cyan)] bg-[var(--accent)]"
                  : "border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display text-xs font-bold leading-tight text-[var(--foreground)]">
                      {v.name}
                    </p>
                    <p className="mt-0.5 font-mono-tech text-[10px] text-[var(--ai-cyan)]">
                      {v.geminiVoice} · {v.tag}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={isPlayingThis ? `Parar ${v.name}` : `Ouvir ${v.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePreview(v.id);
                    }}
                    className={`flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                      isPlayingThis
                        ? "border-[var(--ai-cyan)] bg-[var(--ai-cyan)] text-slate-950"
                        : "border-[var(--border)] bg-[var(--muted)] text-[var(--foreground)] hover:border-[var(--ai-cyan)]"
                    }`}
                  >
                    {isLoadingThis ? (
                      <Loader2 className="h-2.5 w-2.5 animate-spin" />
                    ) : isPlayingThis ? (
                      <Square className="h-2.5 w-2.5" />
                    ) : (
                      <Play className="h-2.5 w-2.5" />
                    )}
                  </button>
                </div>
                {!compact && (
                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--muted-foreground)]">
                    {v.description}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Accent, Emotion, Speed, Intonation & Engine */}
      <div className="grid gap-3 border-t border-[var(--border)] pt-3 sm:grid-cols-2 lg:grid-cols-5">
        {onAccentChange && (
          <div>
            <label className="block text-[11px] font-medium text-[var(--foreground)]">
              Sotaque disponível
            </label>
            <select
              value={accent}
              onChange={(e) => onAccentChange(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--input)] bg-[var(--background)] px-2.5 py-1.5 text-[11px] text-[var(--foreground)]"
            >
              {VOICE_ACCENTS.map((ac) => (
                <option key={ac.id} value={ac.id}>
                  {ac.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {onEmotionChange && (
          <div>
            <label className="block text-[11px] font-medium text-[var(--foreground)]">
              Emoção da interpretação
            </label>
            <select
              value={emotion}
              onChange={(e) => onEmotionChange(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--input)] bg-[var(--background)] px-2.5 py-1.5 text-[11px] text-[var(--foreground)]"
            >
              {VOICE_EMOTIONS.map((em) => (
                <option key={em.id} value={em.id}>
                  {em.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="flex justify-between text-[11px] font-medium text-[var(--foreground)]">
            <span>Velocidade</span>
            <span className="font-mono-tech text-[var(--ai-cyan)]">{rate.toFixed(2)}x</span>
          </label>
          <input
            type="range"
            min={0.65}
            max={1.5}
            step={0.02}
            value={rate}
            onChange={(e) => onRateChange(Number(e.target.value))}
            className="mt-1 w-full accent-blue-500"
          />
        </div>

        <div>
          <label className="flex justify-between text-[11px] font-medium text-[var(--foreground)]">
            <span>Entonação / Tom</span>
            <span className="font-mono-tech text-[var(--ai-cyan)]">{pitch.toFixed(2)}</span>
          </label>
          <input
            type="range"
            min={0.6}
            max={1.4}
            step={0.02}
            value={pitch}
            onChange={(e) => onPitchChange(Number(e.target.value))}
            className="mt-1 w-full accent-blue-500"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[var(--foreground)]">
            Motor de voz
          </label>
          <select
            value={browserVoiceUri}
            onChange={(e) => onBrowserVoiceChange(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[var(--input)] bg-[var(--background)] px-2.5 py-1.5 text-[11px] text-[var(--foreground)]"
          >
            <option value="">IA Neural de Estúdio (28 vozes reais)</option>
            {installedVoices.map((bv) => (
              <option key={bv.voiceURI} value={bv.voiceURI}>
                Dispositivo: {bv.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Authorized Real-Person Voice Upload */}
      {onCustomVoiceChange && (
        <div className="space-y-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--card)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--foreground)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0b3ba8]" />
              Voz personalizada autorizada (gravação própria ou licenciada)
            </span>
            {customVoiceUrl && (
              <button
                type="button"
                onClick={() => {
                  setCustomVoiceName("");
                  onCustomVoiceChange("", "");
                }}
                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-red-600"
              >
                <X className="h-3 w-3" />
                Remover áudio
              </button>
            )}
          </div>
          <label className="flex cursor-pointer items-start gap-2 text-[11px] text-[var(--muted-foreground)]">
            <input
              type="checkbox"
              checked={voiceAuthConsent}
              onChange={(e) => setVoiceAuthConsent(e.target.checked)}
              className="mt-0.5 accent-[#0b3ba8]"
            />
            <span>
              Declaro que a gravação é minha própria voz ou possuo autorização expressa e direitos de uso. Não é permitida clonagem ou imitação não autorizada de vozes de terceiros.
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={customFileRef}
              type="file"
              accept="audio/*"
              onChange={handleCustomAudioUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={!voiceAuthConsent}
              onClick={() => customFileRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--primary)] bg-[var(--accent)] px-3 py-1.5 text-[11px] font-semibold text-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Upload className="h-3 w-3" />
              {customVoiceName ? `Áudio: ${customVoiceName}` : "Carregar locução autorizada (.MP3/.WAV)"}
            </button>
            {customVoiceUrl && (
              <audio src={customVoiceUrl} controls className="h-8 max-w-[240px]" />
            )}
          </div>
        </div>
      )}

      <p className="text-[10px] leading-snug text-[var(--muted-foreground)]">
        Todas as vozes da IA são perfis neurais sintéticos originais em 24kHz (download em WAV incluso). Por ética e proteção autoral, não realizamos clonagem ou imitação não autorizada de terceiros.
      </p>
    </div>
  );
}
