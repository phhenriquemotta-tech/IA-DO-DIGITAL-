import { useEffect, useState } from "react";
import { AlertCircle, Languages, Loader2, RotateCcw } from "lucide-react";
import type { TranslationResult } from "../../types/studio";
import {
  getLanguageLabel,
  getPreferredLanguage,
  setPreferredLanguage,
  subscribePreferredLanguage,
  translateCommunityText,
  TRANSLATION_LANGUAGES,
} from "../../lib/translation";

interface TranslationControlProps {
  text: string;
  compact?: boolean;
  darkMode?: boolean;
  label?: string;
}

/**
 * Reusable inline translation control integrated into posts, comments, replies,
 * descriptions, Digital Wiki articles, Digital Remix texts, and messages.
 * Performs real AI translation via POST /api/community/translate — never simulated.
 */
export function TranslationControl({
  text,
  compact = false,
  darkMode = false,
  label = "Traduzir",
}: TranslationControlProps) {
  const [targetLang, setTargetLang] = useState<string>(() => getPreferredLanguage());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TranslationResult | null>(null);
  const [showTranslated, setShowTranslated] = useState(false);

  useEffect(() => {
    return subscribePreferredLanguage((code) => {
      setTargetLang(code);
    });
  }, []);

  if (!text || text.trim().length < 2) return null;

  const handleTranslate = async (langCode = targetLang) => {
    setError(null);
    setLoading(true);
    try {
      const translated = await translateCommunityText(text, langCode);
      setResult(translated);
      setShowTranslated(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Falha ao traduzir conteúdo. Tente novamente."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={compact ? "mt-1 space-y-1" : "mt-2 space-y-1.5"}>
      <div className="flex flex-wrap items-center gap-2">
        {!result ? (
          <>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleTranslate()}
              className={`ai-icon-hover inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 font-semibold transition-colors disabled:opacity-60 ${
                compact ? "text-[10px]" : "text-[11px]"
              } ${
                darkMode
                  ? "text-[#93c5fd] hover:bg-blue-950/60"
                  : "text-[#0b3ba8] hover:bg-[#eff6ff]"
              }`}
            >
              {loading ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Languages className="h-3 w-3" />
              )}
              <span>{loading ? "Traduzindo..." : label}</span>
            </button>
            {!compact && (
              <select
                value={targetLang}
                aria-label="Idioma de destino"
                onChange={(e) => {
                  const next = e.target.value;
                  setTargetLang(next);
                }}
                className={`rounded-lg border px-1.5 py-0.5 text-[10px] font-medium outline-none ${
                  darkMode
                    ? "border-slate-700 bg-slate-900 text-slate-200"
                    : "border-[#dbe6f5] bg-white text-[#081120]"
                }`}
              >
                {TRANSLATION_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            )}
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-[10.5px]">
            <button
              type="button"
              onClick={() => setShowTranslated((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-0.5 font-bold ${
                darkMode
                  ? "bg-blue-950/60 text-[#93c5fd] hover:bg-blue-900/60"
                  : "bg-[#dfeefd] text-[#0b3ba8] hover:bg-[#bfdbfe]"
              }`}
            >
              <RotateCcw className="h-2.5 w-2.5" />
              {showTranslated ? "Ver original" : "Ver tradução"}
            </button>
            <span className={darkMode ? "text-slate-400" : "text-[#64748b]"}>
              Detectado: <strong>{result.detectedLanguageName}</strong> →{" "}
              <strong>{result.targetLanguageName}</strong>
            </span>
            <select
              value={targetLang}
              aria-label="Trocar idioma da tradução"
              onChange={(e) => {
                const next = e.target.value;
                setTargetLang(next);
                void handleTranslate(next);
              }}
              className={`rounded-md border px-1 py-0.5 text-[10px] outline-none ${
                darkMode
                  ? "border-slate-700 bg-slate-900 text-slate-200"
                  : "border-[#dbe6f5] bg-white text-[#081120]"
              }`}
            >
              {TRANSLATION_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-1.5 rounded-xl border border-blue-200 bg-slate-100 px-2.5 py-1.5 text-[11px] text-[#081120] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b3ba8]" />
          <span>{error}</span>
        </div>
      )}

      {result && showTranslated && (
        <div
          className={`ai-enter-soft rounded-xl border px-3 py-2 text-xs leading-relaxed ${
            darkMode
              ? "border-blue-900/60 bg-blue-950/35 text-slate-100"
              : "border-[#bfdbfe] bg-[#f4f8ff] text-[#081120]"
          }`}
        >
          <p className="whitespace-pre-wrap">{result.translatedText}</p>
        </div>
      )}
    </div>
  );
}

interface DigitalTranslationSectionProps {
  darkMode: boolean;
  showNotice: (kind: "ok" | "error", msg: string) => void;
}

/**
 * Dedicated DIGITAL TRADUÇÃO hub inside Comunidade Digital for configuring
 * preferred language and translating any text on demand via real AI service.
 */
export function DigitalTranslationSection({
  darkMode,
  showNotice,
}: DigitalTranslationSectionProps) {
  const [preferred, setPreferred] = useState<string>(() => getPreferredLanguage());
  const [sourceText, setSourceText] = useState("");
  const [targetLang, setTargetLang] = useState<string>(() => getPreferredLanguage());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TranslationResult | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);

  const handleSavePreferred = (code: string) => {
    setPreferred(code);
    setTargetLang(code);
    setPreferredLanguage(code);
    showNotice("ok", `Idioma preferencial salvo: ${getLanguageLabel(code)}.`);
  };

  const handleTranslate = async () => {
    setError(null);
    if (!sourceText.trim()) {
      setError("Cole ou digite o texto que deseja traduzir.");
      return;
    }
    setLoading(true);
    try {
      const translated = await translateCommunityText(sourceText, targetLang);
      setResult(translated);
      setShowOriginal(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível traduzir agora. Tente novamente."
      );
    } finally {
      setLoading(false);
    }
  };

  const cardCls = darkMode
    ? "border-slate-800 bg-[#0f172a] text-slate-100"
    : "border-[#dbe6f5] bg-white text-[#081120]";

  return (
    <section className="ai-enter-soft space-y-5">
      <div className={`rounded-3xl border p-5 shadow-xs sm:p-6 ${cardCls}`}>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0b3ba8] dark:text-[#93c5fd]">
              Comunidade Digital
            </p>
            <h2 className="mt-1 flex items-center gap-2 font-display text-2xl font-extrabold">
              <Languages className="h-6 w-6 text-[#0b3ba8] dark:text-[#60a5fa]" />
              Digital Tradução
            </h2>
            <p className="mt-1 text-xs text-[#64748b] dark:text-slate-400">
              Tradução automática real com detecção de idioma integrada a publicações, comentários, respostas, descrições, Digital Wiki, Digital Remix e mensagens.
            </p>
          </div>

          <div className="shrink-0 space-y-1">
            <label className="block text-[11px] font-bold text-[#0b3ba8] dark:text-[#93c5fd]">
              Idioma preferencial
            </label>
            <select
              value={preferred}
              onChange={(e) => handleSavePreferred(e.target.value)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold outline-none ${
                darkMode
                  ? "border-slate-700 bg-slate-900 text-white"
                  : "border-[#bfdbfe] bg-[#f8fbff] text-[#081120]"
              }`}
            >
              {TRANSLATION_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className={`rounded-3xl border p-5 shadow-xs sm:p-6 ${cardCls}`}>
        <div className="grid gap-4 md:grid-cols-12">
          <div className="space-y-2 md:col-span-6">
            <label className="block text-xs font-bold">
              Texto para traduzir (detecção automática de idioma)
            </label>
            <textarea
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              rows={7}
              placeholder="Cole um texto em qualquer idioma..."
              className={`w-full rounded-2xl border p-3.5 text-sm outline-none focus:border-[#0b3ba8] ${
                darkMode
                  ? "border-slate-700 bg-slate-900 text-white"
                  : "border-[#dbe6f5] bg-[#f8fbff] text-[#081120]"
              }`}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                value={targetLang}
                aria-label="Traduzir para"
                onChange={(e) => setTargetLang(e.target.value)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold outline-none ${
                  darkMode
                    ? "border-slate-700 bg-slate-900 text-white"
                    : "border-[#dbe6f5] bg-white text-[#081120]"
                }`}
              >
                {TRANSLATION_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    Traduzir para: {l.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleTranslate()}
                className="ai-btn-glow ai-btn-interactive inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Languages className="h-4 w-4" />
                )}
                {loading ? "Traduzindo..." : "Traduzir agora"}
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-between space-y-2 md:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold">
                {result
                  ? showOriginal
                    ? `Texto original (${result.detectedLanguageName})`
                    : `Tradução (${result.targetLanguageName})`
                  : "Resultado da tradução"}
              </span>
              {result && (
                <button
                  type="button"
                  onClick={() => setShowOriginal((v) => !v)}
                  className="cursor-pointer rounded-lg bg-[#dfeefd] px-2.5 py-1 text-[11px] font-bold text-[#0b3ba8] hover:bg-[#bfdbfe]"
                >
                  {showOriginal ? "Mostrar tradução" : "Mostrar original"}
                </button>
              )}
            </div>

            <div
              className={`min-h-[188px] flex-1 rounded-2xl border p-4 text-sm leading-relaxed ${
                darkMode
                  ? "border-slate-700 bg-slate-900/70 text-slate-100"
                  : "border-[#bfdbfe] bg-[#f4f8ff] text-[#081120]"
              }`}
            >
              {error ? (
                <div className="flex items-start gap-2 text-xs font-semibold text-[#081120] dark:text-slate-100">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#0b3ba8]" />
                  <span>{error}</span>
                </div>
              ) : result ? (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-[#0b3ba8] dark:text-[#93c5fd]">
                    Idioma detectado: {result.detectedLanguageName}
                  </p>
                  <p className="whitespace-pre-wrap">
                    {showOriginal ? sourceText : result.translatedText}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-[#64748b] dark:text-slate-400">
                  O resultado aparecerá aqui após a tradução real pelo servidor. Também é possível traduzir diretamente qualquer publicação, comentário, artigo do Digital Wiki, remix ou mensagem do DigiChat usando o botão Traduzir.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
