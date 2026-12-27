import type { CSSProperties } from "react";

export interface VisualEffectPreset {
  id: string;
  label: string;
  cssFilter: string;
  overlayClass?: string;
}

export const COMMUNITY_VISUAL_EFFECTS: VisualEffectPreset[] = [
  { id: "normal", label: "Original", cssFilter: "none" },
  {
    id: "neon_azul",
    label: "Neon Azul",
    cssFilter: "contrast(1.18) saturate(1.35) brightness(1.04)",
    overlayClass:
      "pointer-events-none absolute inset-0 ring-2 ring-inset ring-sky-400/50 shadow-[inset_0_0_48px_rgba(37,99,235,0.45)]",
  },
  {
    id: "cinema",
    label: "Cinema",
    cssFilter: "contrast(1.22) saturate(0.9) sepia(0.14) brightness(0.95)",
    overlayClass:
      "pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/30",
  },
  {
    id: "vibrante",
    label: "Vibrante",
    cssFilter: "saturate(1.55) contrast(1.12) brightness(1.04)",
  },
  {
    id: "retro",
    label: "Retrô",
    cssFilter: "sepia(0.45) contrast(1.08) brightness(0.98) saturate(1.15)",
  },
  {
    id: "pb",
    label: "Preto & Branco",
    cssFilter: "grayscale(1) contrast(1.28) brightness(1.02)",
  },
  {
    id: "glow_ia",
    label: "Glow IA",
    cssFilter: "brightness(1.08) contrast(1.06) saturate(1.25)",
    overlayClass:
      "pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#0b3ba8]/25 via-transparent to-cyan-300/20",
  },
  {
    id: "cyber_glitch",
    label: "Cyberpunk",
    cssFilter: "hue-rotate(-22deg) saturate(1.55) contrast(1.22)",
    overlayClass:
      "pointer-events-none absolute inset-0 shadow-[inset_0_0_40px_rgba(168,85,247,0.38)]",
  },
];

export function getVisualEffectPreset(effectId?: string): VisualEffectPreset {
  return (
    COMMUNITY_VISUAL_EFFECTS.find((e) => e.id === effectId) ||
    COMMUNITY_VISUAL_EFFECTS[0]
  );
}

export function getVisualEffectStyle(effectId?: string): CSSProperties | undefined {
  const preset = getVisualEffectPreset(effectId);
  if (!preset || preset.cssFilter === "none") return undefined;
  return { filter: preset.cssFilter };
}

export const COMMUNITY_OFFICIAL_RULES: Array<{ title: string; description: string }> = [
  {
    title: "1. Respeito e convivência",
    description:
      "Trate todos os membros com cordialidade. Assédio, ofensas, discriminação ou discurso de ódio resultam em remoção e bloqueio.",
  },
  {
    title: "2. Publicações livres de limite artificial",
    description:
      "Você pode publicar textos, artes, GIFs, fotos, Reels, vídeos no Digital Play, Stories 24h e Lives à vontade, respeitando as regras da comunidade.",
  },
  {
    title: "3. Segurança e zero golpes/spam",
    description:
      "É proibido publicar links maliciosos, pirataria, conteúdo ilegal, golpes financeiros ou spam repetitivo.",
  },
  {
    title: "4. Créditos e uso ético de IA",
    description:
      "Respeite direitos autorais, marcas parceiras e identifique colabs de forma transparente.",
  },
  {
    title: "5. Privacidade e proteção de dados",
    description:
      "Não exponha dados pessoais de terceiros (telefone, endereço, documentos) sem consentimento.",
  },
];
