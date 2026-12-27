import { jsPDF } from "jspdf";
import type {
  BrandData,
  CoverThemeId,
  DeckData,
  EbookData,
  StructuredToolData,
  VideoProjectData,
} from "../types/studio";
import { formatTimecode } from "./media";

interface ThemeColors {
  bg: [number, number, number];
  accent: [number, number, number];
  accentSoft: [number, number, number];
  coverText: [number, number, number];
  coverMuted: [number, number, number];
}

const COVER_THEMES: Record<Exclude<CoverThemeId, "custom">, ThemeColors> = {
  cobalt: {
    bg: [18, 42, 114],
    accent: [56, 132, 255],
    accentSoft: [232, 240, 254],
    coverText: [255, 255, 255],
    coverMuted: [195, 214, 252],
  },
  obsidian: {
    bg: [15, 23, 42],
    accent: [59, 130, 246],
    accentSoft: [236, 242, 252],
    coverText: [248, 250, 252],
    coverMuted: [176, 194, 218],
  },
  titanium: {
    bg: [228, 236, 247],
    accent: [29, 78, 216],
    accentSoft: [237, 242, 250],
    coverText: [15, 23, 42],
    coverMuted: [67, 84, 112],
  },
  sapphire: {
    bg: [12, 74, 110],
    accent: [14, 165, 233],
    accentSoft: [224, 242, 254],
    coverText: [255, 255, 255],
    coverMuted: [186, 230, 253],
  },
};

function sanitizeSlug(name: string): string {
  return (name || "documento")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64) || "documento";
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || "#1D4ED8").replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  if (full.length !== 6) return [29, 78, 216];
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return [Number.isNaN(r) ? 29 : r, Number.isNaN(g) ? 78 : g, Number.isNaN(b) ? 216 : b];
}

function isLightRgb([r, g, b]: [number, number, number]): boolean {
  return (0.299 * r + 0.587 * g + 0.114 * b) > 165;
}

function shiftRgb([r, g, b]: [number, number, number], delta: number): [number, number, number] {
  return [
    Math.max(0, Math.min(255, Math.round(r + delta))),
    Math.max(0, Math.min(255, Math.round(g + delta))),
    Math.max(0, Math.min(255, Math.round(b + delta))),
  ];
}

function resolveEbookTheme(ebook: EbookData): ThemeColors {
  if (ebook.customCoverHex && /^#[0-9a-fA-F]{3,6}$/.test(ebook.customCoverHex)) {
    const bg = hexToRgb(ebook.customCoverHex);
    const light = isLightRgb(bg);
    const accent = ebook.coverAccentHex && /^#[0-9a-fA-F]{3,6}$/.test(ebook.coverAccentHex)
      ? hexToRgb(ebook.coverAccentHex)
      : light
      ? shiftRgb(bg, -110)
      : shiftRgb(bg, 75);
    return {
      bg,
      accent,
      accentSoft: [
        Math.min(250, Math.round(bg[0] * 0.1 + 229)),
        Math.min(250, Math.round(bg[1] * 0.1 + 229)),
        Math.min(252, Math.round(bg[2] * 0.1 + 231)),
      ],
      coverText: light ? [15, 23, 42] : [255, 255, 255],
      coverMuted: light ? [51, 65, 85] : [226, 232, 240],
    };
  }
  const base = COVER_THEMES[ebook.coverTheme as keyof typeof COVER_THEMES] ?? COVER_THEMES.cobalt;
  if (ebook.coverAccentHex && /^#[0-9a-fA-F]{3,6}$/.test(ebook.coverAccentHex)) {
    return { ...base, accent: hexToRgb(ebook.coverAccentHex) };
  }
  return base;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 15000);
}

export function getSafeFilename(title: string, ext: string): string {
  return `${sanitizeSlug(title)}.${ext}`;
}

export async function rasterizeSvgToDataUrl(
  svgCode: string,
  width = 1200,
  height = 1697,
): Promise<string | null> {
  if (typeof window === "undefined" || !svgCode) return null;
  try {
    const svgBlob = new Blob([svgCode], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const dataUrl = await new Promise<string | null>((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/png"));
        } catch {
          resolve(null);
        } finally {
          URL.revokeObjectURL(url);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
    return dataUrl;
  } catch {
    return null;
  }
}

export function generateEbookPdfBlob(ebook: EbookData): Blob {
  const pageDims: [number, number] =
    ebook.pdfFormat === "book" ? [152.4, 228.6] : ebook.pdfFormat === "square" ? [210, 210] : [210, 297];
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: ebook.pdfFormat === "a4" || !ebook.pdfFormat ? "a4" : pageDims,
  });
  const pageW = pageDims[0];
  const pageH = pageDims[1];
  const marginX = ebook.pdfFormat === "book" ? 16 : 20;
  const contentW = pageW - marginX * 2;
  const theme = resolveEbookTheme(ebook);
  const coverStyle = ebook.coverStyle || "geometric";
  const coverLayout = ebook.coverLayout || "classic";
  const tagline = (ebook.coverTagline || "A I.A DO DIGITAL  ·  EDIÇÃO DE COLEÇÃO").toUpperCase();
  const pdfFontName: "helvetica" | "times" | "courier" =
    /playfair|merriweather|serif/i.test(ebook.coverFontFamily || "")
      ? "times"
      : /mono|courier/i.test(ebook.coverFontFamily || "")
      ? "courier"
      : "helvetica";

  const hasGradientTarget = Boolean(
    ebook.coverGradientHex && /^#[0-9a-fA-F]{3,6}$/.test(ebook.coverGradientHex),
  );
  const gradEndRgb: [number, number, number] = hasGradientTarget
    ? hexToRgb(ebook.coverGradientHex!)
    : shiftRgb(theme.bg, isLightRgb(theme.bg) ? -48 : -38);

  // --- COVER PAGE ---
  doc.setFillColor(...theme.bg);
  doc.rect(0, 0, pageW, pageH, "F");

  let hasCustomImage = false;
  if (ebook.coverImageDataUrl && /^data:image\/(png|jpeg|jpg);base64,/i.test(ebook.coverImageDataUrl)) {
    try {
      const fmt = /image\/(jpeg|jpg)/i.test(ebook.coverImageDataUrl) ? "JPEG" : "PNG";
      doc.addImage(ebook.coverImageDataUrl, fmt, 0, 0, pageW, pageH, undefined, "FAST");
      hasCustomImage = true;
    } catch {
      hasCustomImage = false;
    }
  }

  if (!hasCustomImage) {
    if (coverStyle === "gradient" || hasGradientTarget) {
      const steps = 20;
      const bandH = pageH / steps;
      for (let s = 0; s < steps; s++) {
        const t = s / (steps - 1);
        const shade: [number, number, number] = [
          Math.round(theme.bg[0] + (gradEndRgb[0] - theme.bg[0]) * t),
          Math.round(theme.bg[1] + (gradEndRgb[1] - theme.bg[1]) * t),
          Math.round(theme.bg[2] + (gradEndRgb[2] - theme.bg[2]) * t),
        ];
        doc.setFillColor(...shade);
        doc.rect(0, s * bandH, pageW, bandH + 0.6, "F");
      }
    }

    if (coverStyle === "editorial" || coverStyle === "academico" || coverStyle === "elegante" || coverStyle === "vintage") {
      doc.setDrawColor(...theme.accent);
      doc.setLineWidth(coverStyle === "elegante" ? 0.9 : 1.2);
      doc.rect(12, 12, pageW - 24, pageH - 24);
      doc.setLineWidth(0.35);
      doc.rect(16, 16, pageW - 32, pageH - 32);
    } else if (coverStyle === "luxuoso") {
      doc.setDrawColor(...theme.accent);
      doc.setLineWidth(1.6);
      doc.rect(10, 10, pageW - 20, pageH - 20);
      doc.setLineWidth(0.45);
      doc.rect(14.5, 14.5, pageW - 29, pageH - 29);
      doc.setFillColor(...theme.accent);
      doc.rect(marginX, 24, pageW - marginX * 2, 0.8, "F");
    } else if (coverStyle === "modern" || coverStyle === "moderno" || coverStyle === "empresarial") {
      doc.setFillColor(...theme.accent);
      doc.rect(0, 0, 12, pageH, "F");
      doc.circle(pageW - 20, 34, 32, "F");
    } else if (coverStyle === "tecnologico" || coverStyle === "futurista" || coverStyle === "3d") {
      doc.setDrawColor(...theme.accent);
      doc.setLineWidth(0.28);
      for (let gx = 16; gx < pageW; gx += 18) {
        doc.line(gx, 0, gx, pageH);
      }
      for (let gy = 16; gy < pageH; gy += 18) {
        doc.line(0, gy, pageW, gy);
      }
      doc.setLineWidth(1.1);
      doc.circle(pageW - 36, pageH - 68, 28);
      doc.circle(pageW - 36, pageH - 68, 17);
    } else if (coverStyle === "religioso") {
      doc.setDrawColor(...theme.accent);
      doc.setLineWidth(0.8);
      doc.rect(14, 14, pageW - 28, pageH - 28);
      doc.setLineWidth(0.5);
      doc.line(pageW / 2, 26, pageW / 2, 46);
      doc.line(pageW / 2 - 7, 33, pageW / 2 + 7, 33);
    } else if (coverStyle === "infantil" || coverStyle === "ilustrado") {
      doc.setFillColor(...theme.accent);
      doc.circle(26, 28, 14, "F");
      doc.circle(pageW - 24, pageH - 42, 22, "F");
      doc.setDrawColor(...theme.accent);
      doc.setLineWidth(1.2);
      doc.roundedRect(12, 12, pageW - 24, pageH - 24, 8, 8);
    } else if (coverStyle === "romantico") {
      doc.setDrawColor(...theme.accent);
      doc.setLineWidth(0.7);
      doc.roundedRect(14, 14, pageW - 28, pageH - 28, 12, 12);
      doc.circle(pageW - 38, 42, 18);
    } else if (coverStyle === "cinematografico" || coverStyle === "realista" || coverStyle === "fotografico") {
      doc.setFillColor(8, 14, 28);
      doc.rect(0, 0, pageW, 18, "F");
      doc.rect(0, pageH - 18, pageW, 18, "F");
      doc.setDrawColor(...theme.accent);
      doc.setLineWidth(0.6);
      doc.line(marginX, pageH - 54, pageW - marginX, pageH - 54);
    } else if (coverStyle === "minimal" || coverStyle === "minimalista" || coverStyle === "educativo") {
      doc.setDrawColor(...theme.accent);
      doc.setLineWidth(0.6);
      doc.line(marginX, pageH - 58, pageW - marginX, pageH - 58);
    } else {
      doc.setDrawColor(...theme.accent);
      doc.setLineWidth(0.35);
      for (let i = 0; i < 6; i++) {
        doc.rect(14 + i * 6, 14 + i * 6, pageW - 28 - i * 12, pageH - 28 - i * 12);
      }
      doc.circle(pageW - 46, pageH - 86, 22);
      doc.circle(pageW - 46, pageH - 86, 13);
    }
  }

  // Only render typography overlay when user didn't choose a pre-titled image
  if (!ebook.coverHideOverlayText) {
    if (hasCustomImage) {
      const scrimColor: [number, number, number] = isLightRgb(theme.bg) ? [248, 250, 252] : [6, 10, 22];
      doc.setFillColor(...scrimColor);
      try {
        const GStateCtor = (doc as unknown as { GState?: new (opts: { opacity: number }) => unknown }).GState;
        if (GStateCtor) {
          doc.saveGraphicsState();
          doc.setGState(new GStateCtor({ opacity: coverLayout === "bottom" ? 0.58 : 0.42 }) as never);
          doc.rect(0, 0, pageW, pageH, "F");
          doc.restoreGraphicsState();
        }
      } catch {
        // Fallback: no scrim if GState unavailable
      }
    }

    const titleSize = ebook.pdfFormat === "book" ? 24 : coverLayout === "magazine" ? 34 : 30;
    const subSize = ebook.pdfFormat === "book" ? 12 : 14;
    const titleLines = doc.splitTextToSize(ebook.title || "Ebook Digital", contentW - 8);
    const subLines = doc.splitTextToSize(ebook.subtitle || "", contentW - 10);
    const isCentered = coverLayout === "centered";
    const textX = isCentered ? pageW / 2 : marginX;
    const textAlign: "center" | "left" = isCentered ? "center" : "left";

    const blockTop =
      coverLayout === "bottom"
        ? Math.max(48, pageH - 125)
        : coverLayout === "centered"
        ? Math.max(54, pageH * 0.36)
        : coverLayout === "magazine"
        ? 44
        : 66;

    doc.setTextColor(...theme.coverMuted);
    doc.setFont(pdfFontName, "bold");
    doc.setFontSize(9.5);
    doc.text(tagline, textX, coverLayout === "bottom" ? blockTop - 18 : 34, { align: textAlign });

    doc.setFillColor(...theme.accent);
    if (isCentered) {
      doc.rect(pageW / 2 - 17, blockTop - 12, 34, 2.2, "F");
    } else {
      doc.rect(marginX, blockTop - 12, 34, 2.2, "F");
    }

    doc.setTextColor(...theme.coverText);
    doc.setFont(pdfFontName, "bold");
    doc.setFontSize(titleSize);
    doc.text(titleLines, textX, blockTop, { align: textAlign });

    const subtitleY = blockTop + titleLines.length * (titleSize * 0.41) + 6;
    doc.setFont(pdfFontName, "normal");
    doc.setFontSize(subSize);
    doc.setTextColor(...theme.coverMuted);
    doc.text(subLines, textX, subtitleY, { align: textAlign });

    doc.setDrawColor(...theme.accent);
    doc.setLineWidth(0.5);
    doc.line(marginX, pageH - 52, pageW - marginX, pageH - 52);

    doc.setTextColor(...theme.coverText);
    doc.setFont(pdfFontName, "bold");
    doc.setFontSize(11.5);
    doc.text(ebook.author || "A I.A DO DIGITAL", textX, pageH - 40, { align: textAlign });

    doc.setTextColor(...theme.coverMuted);
    doc.setFont(pdfFontName, "normal");
    doc.setFontSize(9);
    const yearStr = new Date(ebook.createdAt || Date.now()).getFullYear();
    doc.text(
      `${ebook.chapters.length} capítulos  ·  Público: ${(ebook.targetAudience || "Geral").slice(0, 32)}  ·  ${yearStr}`,
      textX,
      pageH - 32,
      { align: textAlign },
    );
  }

  // Helper to add interior header & footer later
  const addPageChrome = (label: string, pageNum: number) => {
    doc.setDrawColor(220, 228, 240);
    doc.setLineWidth(0.25);
    doc.line(marginX, 16, pageW - marginX, 16);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(String(ebook.title || "Ebook Digital").slice(0, 48), marginX, 12.5);
    doc.text(label, pageW - marginX, 12.5, { align: "right" });

    doc.line(marginX, pageH - 16, pageW - marginX, pageH - 16);
    doc.text("A I.A DO DIGITAL — Edição em PDF", marginX, pageH - 10.5);
    doc.setFont("helvetica", "bold");
    doc.text(String(pageNum), pageW - marginX, pageH - 10.5, { align: "right" });
  };

  // --- SUMMARY & TOC PLACEHOLDER PAGE ---
  doc.addPage();
  const tocPageNumber = doc.getNumberOfPages();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...theme.accent);
  doc.text("APRESENTAÇÃO & SUMÁRIO", marginX, 30);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(15, 23, 42);
  doc.text("Sobre este livro", marginX, 41);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(51, 65, 85);
  const summaryLines = doc.splitTextToSize(ebook.summary || "", contentW);
  doc.text(summaryLines, marginX, 52, { lineHeightFactor: 1.5 });

  let tocStartY = 52 + summaryLines.length * 6.5 + 16;
  doc.setFillColor(...theme.accentSoft);
  doc.roundedRect(marginX, tocStartY - 8, contentW, 12, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...theme.accent);
  doc.text("Sumário dos Capítulos", marginX + 5, tocStartY - 0.5);
  tocStartY += 12;

  const chapterStartPages: Array<{ label: string; page: number }> = [];

  // --- CHAPTER PAGES ---
  for (const chapter of ebook.chapters) {
    doc.addPage();
    const startPage = doc.getNumberOfPages();
    chapterStartPages.push({
      label: `Capítulo ${String(chapter.number).padStart(2, "0")} — ${chapter.title}`,
      page: startPage,
    });

    let y = 32;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...theme.accent);
    doc.text(`CAPÍTULO ${String(chapter.number).padStart(2, "0")}`, marginX, y);
    y += 9;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.setTextColor(15, 23, 42);
    const chTitleLines = doc.splitTextToSize(String(chapter.title || `Capítulo ${chapter.number}`), contentW);
    doc.text(chTitleLines, marginX, y);
    y += chTitleLines.length * 8.5 + 4;

    // Objective bar
    doc.setFillColor(...theme.accentSoft);
    const objLines = doc.splitTextToSize(`Objetivo: ${String(chapter.objective || "")}`, contentW - 10);
    const objBoxH = Math.max(12, objLines.length * 5.2 + 7);
    doc.roundedRect(marginX, y, contentW, objBoxH, 2, 2, "F");
    doc.setFont("helvetica", "italic");
    doc.setFontSize(10);
    doc.setTextColor(30, 58, 138);
    doc.text(objLines, marginX + 5, y + 6.5, { lineHeightFactor: 1.35 });
    y += objBoxH + 10;

    const ensureSpace = (needed: number) => {
      if (y + needed > pageH - 26) {
        doc.addPage();
        y = 30;
      }
    };

    // Paragraphs
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    for (const para of chapter.paragraphs ?? []) {
      const pLines = doc.splitTextToSize(para, contentW);
      const blockH = pLines.length * 6.1 + 5;
      ensureSpace(blockH);
      doc.text(pLines, marginX, y, { lineHeightFactor: 1.48 });
      y += blockH;
    }

    // Callout Box
    if (chapter.callout) {
      const callLines = doc.splitTextToSize(chapter.callout, contentW - 14);
      const callH = Math.max(18, callLines.length * 5.5 + 14);
      ensureSpace(callH + 8);
      y += 4;
      doc.setFillColor(245, 248, 255);
      doc.setDrawColor(...theme.accent);
      doc.setLineWidth(0.35);
      doc.roundedRect(marginX, y, contentW, callH, 2, 2, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(...theme.accent);
      doc.text("PONTO-CHAVE", marginX + 7, y + 7);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text(callLines, marginX + 7, y + 13.5, { lineHeightFactor: 1.4 });
      y += callH + 10;
    }

    // Key Takeaways
    if (chapter.keyTakeaways?.length) {
      ensureSpace(24);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text("Principais aprendizados", marginX, y);
      y += 7;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      doc.setTextColor(51, 65, 85);
      for (const item of chapter.keyTakeaways) {
        const lines = doc.splitTextToSize(`• ${item}`, contentW - 4);
        ensureSpace(lines.length * 5.5 + 4);
        doc.text(lines, marginX + 3, y, { lineHeightFactor: 1.4 });
        y += lines.length * 5.5 + 3.5;
      }
      y += 4;
    }

    // Checklist
    if (chapter.checklist?.length) {
      ensureSpace(24);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text("Checklist prático", marginX, y);
      y += 7;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      doc.setTextColor(30, 41, 59);
      for (const item of chapter.checklist) {
        const lines = doc.splitTextToSize(item, contentW - 10);
        ensureSpace(lines.length * 5.5 + 5);
        doc.setDrawColor(...theme.accent);
        doc.setLineWidth(0.35);
        doc.rect(marginX + 1, y - 3.3, 3.6, 3.6);
        doc.text(lines, marginX + 8, y, { lineHeightFactor: 1.4 });
        y += lines.length * 5.5 + 4;
      }
    }
  }

  // --- CONCLUSION & ACTION PLAN ---
  doc.addPage();
  const conclusionPage = doc.getNumberOfPages();
  chapterStartPages.push({ label: "Conclusão & Plano de Ação", page: conclusionPage });

  let cy = 34;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...theme.accent);
  doc.text("ENCERRAMENTO", marginX, cy);
  cy += 9;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(15, 23, 42);
  doc.text("Conclusão", marginX, cy);
  cy += 11;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59);
  const concLines = doc.splitTextToSize(ebook.conclusion || "", contentW);
  doc.text(concLines, marginX, cy, { lineHeightFactor: 1.5 });
  cy += concLines.length * 6.3 + 14;

  if (ebook.actionPlan?.length) {
    doc.setFillColor(...theme.accentSoft);
    doc.roundedRect(marginX, cy, contentW, 11, 2, 2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...theme.accent);
    doc.text("Plano de Ação Imediato", marginX + 5, cy + 7.2);
    cy += 18;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    ebook.actionPlan.forEach((step, idx) => {
      const sLines = doc.splitTextToSize(`${idx + 1}. ${step}`, contentW - 4);
      if (cy + sLines.length * 6 > pageH - 30) {
        doc.addPage();
        cy = 32;
      }
      doc.text(sLines, marginX + 2, cy, { lineHeightFactor: 1.45 });
      cy += sLines.length * 6 + 4;
    });
  }

  // --- BACK COVER ---
  doc.addPage();
  doc.setFillColor(...theme.bg);
  doc.rect(0, 0, pageW, pageH, "F");
  doc.setTextColor(...theme.coverText);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("A I.A DO DIGITAL", pageW / 2, pageH / 2 - 10, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(...theme.coverMuted);
  doc.text("Criado no Estúdio Ilimitado de Criação Digital", pageW / 2, pageH / 2 + 2, { align: "center" });
  doc.text("PH Digital Artes · PH Prompt", pageW / 2, pageH / 2 + 12, { align: "center" });

  // Fill TOC on page 2 with exact real page numbers!
  doc.setPage(tocPageNumber);
  let itemY = tocStartY;
  doc.setFontSize(10.5);
  for (const entry of chapterStartPages) {
    if (itemY > pageH - 28) break;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(30, 41, 59);
    const shortLabel = entry.label.length > 68 ? `${entry.label.slice(0, 65)}...` : entry.label;
    doc.text(shortLabel, marginX + 2, itemY);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...theme.accent);
    doc.text(String(entry.page), pageW - marginX - 2, itemY, { align: "right" });
    doc.setDrawColor(230, 236, 245);
    doc.setLineWidth(0.2);
    doc.line(marginX + 2, itemY + 2.5, pageW - marginX - 2, itemY + 2.5);
    itemY += 9.5;
  }

  // Apply headers & footers to all interior pages (skip cover & back cover)
  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p < totalPages; p++) {
    doc.setPage(p);
    addPageChrome(p === 2 ? "Sumário" : "Conteúdo", p);
  }

  return doc.output("blob");
}

export function generateVideoScriptPdfBlob(video: VideoProjectData): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = 210;
  const pageH = 297;
  const mx = 18;
  const cw = pageW - mx * 2;

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 56, "F");
  doc.setFillColor(56, 132, 255);
  doc.rect(0, 0, pageW, 3.2, "F");
  doc.setTextColor(147, 197, 253);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("A I.A DO DIGITAL  ·  ROTEIRO & STORYBOARD CINEMATOGRÁFICO", mx, 18);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  const tLines = doc.splitTextToSize(video.title, cw);
  doc.text(tLines, mx, 29);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Duração: ${formatTimecode(video.totalDurationSeconds)}  ·  Formato: ${video.aspectRatio}  ·  Cenas: ${video.scenes.length}  ·  Estilo: ${video.visualStyle}`,
    mx,
    47
  );

  let y = 68;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("Sinopse", mx, y);
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  const synLines = doc.splitTextToSize(video.synopsis, cw);
  doc.text(synLines, mx, y, { lineHeightFactor: 1.45 });
  y += synLines.length * 5.4 + 10;

  for (const scene of video.scenes) {
    const narLines = doc.splitTextToSize(`Narração: ${scene.narration}`, cw - 8);
    const visLines = doc.splitTextToSize(`Direção visual (${scene.cameraMovement}): ${scene.visualDirection}`, cw - 8);
    const prmLines = doc.splitTextToSize(`Prompt IA: ${scene.imagePrompt}`, cw - 8);
    const boxH = 16 + narLines.length * 4.8 + visLines.length * 4.6 + prmLines.length * 4.2 + 8;

    if (y + boxH > pageH - 20) {
      doc.addPage();
      y = 20;
    }

    doc.setFillColor(246, 249, 255);
    doc.setDrawColor(216, 226, 243);
    doc.roundedRect(mx, y, cw, boxH, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(29, 78, 216);
    doc.text(
      `Cena ${String(scene.index).padStart(2, "0")} · ${scene.actTitle}`,
      mx + 4,
      y + 6.5
    );
    doc.setFont("helvetica", "bold");
    doc.setTextColor(71, 85, 105);
    doc.text(
      `${formatTimecode(scene.startTimeSec)} – ${formatTimecode(scene.endTimeSec)}`,
      mx + cw - 4,
      y + 6.5,
      { align: "right" }
    );

    let sy = y + 12.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(narLines, mx + 4, sy, { lineHeightFactor: 1.38 });
    sy += narLines.length * 4.8 + 2.5;

    doc.setTextColor(51, 65, 85);
    doc.setFontSize(9);
    doc.text(visLines, mx + 4, sy, { lineHeightFactor: 1.35 });
    sy += visLines.length * 4.6 + 2;

    doc.setTextColor(100, 116, 139);
    doc.setFontSize(8.2);
    doc.text(prmLines, mx + 4, sy, { lineHeightFactor: 1.32 });

    y += boxH + 6;
  }

  return doc.output("blob");
}

export function generateDeckPdfBlob(deck: DeckData): Blob {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = 297;
  const pageH = 210;

  // Title slide
  doc.setFillColor(18, 42, 114);
  doc.rect(0, 0, pageW, pageH, "F");
  doc.setFillColor(59, 130, 246);
  doc.rect(24, 62, 42, 2.5, "F");
  doc.setTextColor(191, 219, 254);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("A I.A DO DIGITAL  ·  APRESENTAÇÃO", 24, 52);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(34);
  const tLines = doc.splitTextToSize(deck.title, pageW - 56);
  doc.text(tLines, 24, 84);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(15);
  doc.setTextColor(219, 234, 254);
  const sLines = doc.splitTextToSize(deck.subtitle || "", pageW - 64);
  doc.text(sLines, 24, 84 + tLines.length * 14 + 6);

  for (const slide of deck.slides) {
    doc.addPage();
    doc.setFillColor(250, 252, 255);
    doc.rect(0, 0, pageW, pageH, "F");
    doc.setFillColor(29, 78, 216);
    doc.rect(0, 0, pageW, 6, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(29, 78, 216);
    doc.text(`SLIDE ${String(slide.number).padStart(2, "0")}`, 22, 26);

    doc.setFontSize(26);
    doc.setTextColor(15, 23, 42);
    doc.text(doc.splitTextToSize(slide.title, pageW - 44), 22, 40);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(13);
    doc.setTextColor(71, 85, 105);
    doc.text(doc.splitTextToSize(slide.subtitle || "", pageW - 44), 22, 54);

    let by = 78;
    doc.setFontSize(14);
    doc.setTextColor(30, 41, 59);
    for (const bullet of slide.bullets) {
      const bLines = doc.splitTextToSize(bullet, pageW - 58);
      doc.setFillColor(37, 99, 235);
      doc.circle(26, by - 1.5, 1.8, "F");
      doc.text(bLines, 32, by, { lineHeightFactor: 1.45 });
      by += bLines.length * 7.8 + 8;
    }

    if (slide.speakerNotes) {
      doc.setDrawColor(226, 232, 240);
      doc.line(22, pageH - 28, pageW - 22, pageH - 28);
      doc.setFontSize(9.5);
      doc.setTextColor(100, 116, 139);
      doc.text(doc.splitTextToSize(`Nota: ${slide.speakerNotes}`, pageW - 44).slice(0, 2), 22, pageH - 20);
    }
  }

  return doc.output("blob");
}

export function generateBrandPdfBlob(brand: BrandData): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const mx = 20;
  const cw = 170;

  doc.setFillColor(18, 42, 114);
  doc.rect(0, 0, 210, 62, "F");
  doc.setTextColor(191, 219, 254);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("BRAND BOOK & IDENTIDADE VISUAL", mx, 20);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(28);
  doc.text(brand.brandName, mx, 34);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.text(doc.splitTextToSize(brand.tagline, cw), mx, 46);

  let y = 78;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("Posicionamento", mx, y);
  y += 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(51, 65, 85);
  const posLines = doc.splitTextToSize(brand.positioning, cw);
  doc.text(posLines, mx, y, { lineHeightFactor: 1.45 });
  y += posLines.length * 5.6 + 12;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("Paleta de Cores", mx, y);
  y += 8;

  for (const color of brand.palette) {
    const [r, g, b] = hexToRgb(color.hex);
    doc.setFillColor(r, g, b);
    doc.roundedRect(mx, y, 22, 14, 2, 2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${color.name}  ·  ${color.hex.toUpperCase()}`, mx + 28, y + 5.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(doc.splitTextToSize(color.usage, cw - 30), mx + 28, y + 11);
    y += 20;
  }

  y += 4;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("Tipografia & Voz", mx, y);
  y += 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`Display: ${brand.typography.display}   |   Corpo: ${brand.typography.body}`, mx, y);
  y += 6;
  const ratLines = doc.splitTextToSize(brand.typography.rationale, cw);
  doc.text(ratLines, mx, y, { lineHeightFactor: 1.4 });
  y += ratLines.length * 5.6 + 8;

  doc.text(`Tom de voz: ${brand.toneOfVoice.join(" · ")}`, mx, y);
  y += 10;
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text("Resumo de Briefing", mx, y);
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setTextColor(51, 65, 85);
  doc.text(doc.splitTextToSize(brand.briefingSummary, cw), mx, y, { lineHeightFactor: 1.45 });

  return doc.output("blob");
}

export function generateDocPdfBlob(docData: StructuredToolData, badge = "DOCUMENTO DIGITAL"): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const mx = 18;
  const cw = 174;
  const pageH = 297;

  doc.setFillColor(18, 42, 114);
  doc.rect(0, 0, 210, 44, "F");
  doc.setFillColor(56, 132, 255);
  doc.rect(0, 0, 210, 3, "F");
  doc.setTextColor(191, 219, 254);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(`A I.A DO DIGITAL  ·  ${badge}`, mx, 15);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(19);
  doc.text(doc.splitTextToSize(docData.title, cw), mx, 27);

  let y = 56;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(51, 65, 85);
  const sumLines = doc.splitTextToSize(docData.summary, cw);
  doc.text(sumLines, mx, y, { lineHeightFactor: 1.45 });
  y += sumLines.length * 5.6 + 10;

  for (const section of docData.sections) {
    const cLines = doc.splitTextToSize(section.content, cw);
    if (y + 18 + cLines.length * 5.2 > pageH - 22) {
      doc.addPage();
      y = 24;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(29, 78, 216);
    doc.text(section.heading, mx, y);
    y += 6.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.2);
    doc.setTextColor(30, 41, 59);
    doc.text(cLines, mx, y, { lineHeightFactor: 1.42 });
    y += cLines.length * 5.2 + 4;

    if (section.bullets?.length) {
      for (const b of section.bullets) {
        const bLines = doc.splitTextToSize(`• ${b}`, cw - 5);
        if (y + bLines.length * 5 > pageH - 22) {
          doc.addPage();
          y = 24;
        }
        doc.text(bLines, mx + 3, y, { lineHeightFactor: 1.38 });
        y += bLines.length * 5 + 2.5;
      }
      y += 4;
    }
  }

  if (docData.nextSteps?.length) {
    if (y + 30 > pageH - 20) {
      doc.addPage();
      y = 24;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text("Próximos Passos", mx, y);
    y += 6.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    docData.nextSteps.forEach((step, idx) => {
      const sLines = doc.splitTextToSize(`${idx + 1}. ${step}`, cw);
      doc.text(sLines, mx, y);
      y += sLines.length * 5.2 + 2.5;
    });
  }

  return doc.output("blob");
}
