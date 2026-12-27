import type { TranslationResult } from "../types/studio";

export interface SupportedLanguage {
  code: string;
  label: string;
}

export const TRANSLATION_LANGUAGES: SupportedLanguage[] = [
  { code: "pt-BR", label: "Português (Brasil)" },
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "it", label: "Italiano" },
  { code: "ja", label: "日本語 (Japonês)" },
  { code: "ko", label: "한국어 (Coreano)" },
  { code: "zh-CN", label: "中文 (Chinês)" },
  { code: "ru", label: "Русский (Russo)" },
  { code: "ar", label: "العربية (Árabe)" },
];

const PREF_KEY = "ia_digital_preferred_language_v1";
const PREF_EVENT = "ia-digital:preferred-lang-changed";
const memoryCache = new Map<string, TranslationResult>();

export function getPreferredLanguage(): string {
  try {
    const saved = localStorage.getItem(PREF_KEY);
    if (saved && TRANSLATION_LANGUAGES.some((l) => l.code === saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return "pt-BR";
}

export function setPreferredLanguage(code: string): void {
  try {
    localStorage.setItem(PREF_KEY, code);
    window.dispatchEvent(new CustomEvent(PREF_EVENT, { detail: code }));
  } catch {
    // ignore
  }
}

export function subscribePreferredLanguage(cb: (code: string) => void): () => void {
  const handler = (ev: Event) => {
    const ce = ev as CustomEvent<string>;
    if (ce.detail) cb(ce.detail);
  };
  window.addEventListener(PREF_EVENT, handler);
  return () => window.removeEventListener(PREF_EVENT, handler);
}

export function getLanguageLabel(code: string): string {
  return TRANSLATION_LANGUAGES.find((l) => l.code === code)?.label || code;
}

export async function translateCommunityText(
  text: string,
  targetLanguageCode?: string
): Promise<TranslationResult> {
  const cleanText = text.trim();
  if (!cleanText) {
    throw new Error("Não há texto disponível para traduzir.");
  }
  const target = targetLanguageCode || getPreferredLanguage();
  const cacheKey = `${target}::${cleanText.slice(0, 600)}::${cleanText.length}`;
  const cached = memoryCache.get(cacheKey);
  if (cached) return cached;

  const res = await fetch("/api/community/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: cleanText,
      targetLanguage: target,
      targetLanguageName: getLanguageLabel(target),
    }),
  });
  let payload: Record<string, unknown> = {};
  try {
    payload = (await res.json()) as Record<string, unknown>;
  } catch {
    payload = {};
  }
  if (!res.ok) {
    const msg =
      typeof payload.error === "string" && payload.error.trim()
        ? payload.error
        : "Não foi possível concluir a tradução agora. Tente novamente em instantes.";
    throw new Error(msg);
  }
  const result: TranslationResult = {
    detectedLanguageCode: String(payload.detectedLanguageCode || "und"),
    detectedLanguageName: String(payload.detectedLanguageName || "Idioma detectado"),
    targetLanguageCode: String(payload.targetLanguageCode || target),
    targetLanguageName: String(payload.targetLanguageName || getLanguageLabel(target)),
    translatedText: String(payload.translatedText || "").trim(),
  };
  if (!result.translatedText) {
    throw new Error("A tradução retornou vazia. Tente novamente.");
  }
  memoryCache.set(cacheKey, result);
  if (memoryCache.size > 150) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey) memoryCache.delete(firstKey);
  }
  return result;
}
