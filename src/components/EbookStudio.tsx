import { useMemo, useRef, useState } from "react";
import { BookOpen, Box, Check, ChevronDown, Copy, Download, Eye, FileCode, Image as ImageIcon, Loader2, Palette, RefreshCw, Sparkles, Trash2, Upload, Wand2 } from "lucide-react";
import type {
  CoverStyleId,
  EbookCoverLayoutId,
  EbookCoverPrompts,
  EbookCoverResult,
  EbookData,
  EbookPdfFormatId,
  GenerationProfileId,
  HandoffMediaPayload,
  StudioLanguage,
} from "../types/studio";
import { downloadBlob, generateEbookPdfBlob, getSafeFilename, rasterizeSvgToDataUrl } from "../lib/pdf";
import { safeFetchJson } from "../lib/api";

interface EbookStudioProps {
  initialData?: EbookData | null;
  onSaved: (ebook: EbookData) => void;
  onOpenPdf: (blob: Blob, filename: string, title: string) => void;
  onSendToPhotoStudio?: (payload: HandoffMediaPayload) => void;
}

interface ColorFamily {
  name: string;
  colors: Array<{ name: string; hex: string }>;
}

const GLOBAL_COLOR_FAMILIES: ColorFamily[] = [
  {
    name: "Azuis & Céus",
    colors: [
      { name: "Cobalto", hex: "#122A72" },
      { name: "Safira", hex: "#0C4A6E" },
      { name: "Azul Royal", hex: "#1D4ED8" },
      { name: "Noite Marinho", hex: "#0F294A" },
      { name: "Petróleo", hex: "#134E5E" },
      { name: "Ciano Elétrico", hex: "#0891B2" },
      { name: "Índigo", hex: "#312E81" },
      { name: "Celeste", hex: "#60A5FA" },
    ],
  },
  {
    name: "Verdes & Natureza",
    colors: [
      { name: "Esmeralda", hex: "#065F46" },
      { name: "Floresta", hex: "#14532D" },
      { name: "Jade", hex: "#0F766E" },
      { name: "Oliva", hex: "#3F6212" },
      { name: "Menta", hex: "#10B981" },
      { name: "Musgo", hex: "#365314" },
      { name: "Sálvia", hex: "#84A98C" },
      { name: "Água Clara", hex: "#5EEAD4" },
    ],
  },
  {
    name: "Roxos & Galáxia",
    colors: [
      { name: "Ametista", hex: "#581C87" },
      { name: "Violeta", hex: "#6D28D9" },
      { name: "Uva Profundo", hex: "#4C1D95" },
      { name: "Berinjela", hex: "#3B0764" },
      { name: "Orquídea", hex: "#9333EA" },
      { name: "Ameixa", hex: "#701A75" },
      { name: "Magenta", hex: "#A21CAF" },
      { name: "Lavanda", hex: "#C4B5FD" },
    ],
  },
  {
    name: "Vermelhos & Terracota",
    colors: [
      { name: "Rubi", hex: "#881337" },
      { name: "Vinho Bordô", hex: "#641220" },
      { name: "Carmim", hex: "#991B1B" },
      { name: "Cereja", hex: "#BE123C" },
      { name: "Terracota", hex: "#9A3412" },
      { name: "Tijolo", hex: "#B45309" },
      { name: "Coral", hex: "#EA580C" },
      { name: "Salmão", hex: "#FB7185" },
    ],
  },
  {
    name: "Ouro, Laranja & Sol",
    colors: [
      { name: "Ouro Nobre", hex: "#A16207" },
      { name: "Âmbar", hex: "#D97706" },
      { name: "Bronze", hex: "#78350F" },
      { name: "Cobre", hex: "#9C4221" },
      { name: "Mostarda", hex: "#CA8A04" },
      { name: "Sol Vibrante", hex: "#F59E0B" },
      { name: "Pêssego", hex: "#FDBA74" },
      { name: "Mel Claro", hex: "#FDE68A" },
    ],
  },
  {
    name: "Rosas & Elegância",
    colors: [
      { name: "Rose Gold", hex: "#B76E79" },
      { name: "Pink Editorial", hex: "#BE185D" },
      { name: "Framboesa", hex: "#9D174D" },
      { name: "Malva", hex: "#86198F" },
      { name: "Blush", hex: "#F9A8D4" },
      { name: "Champagne", hex: "#E7D3B7" },
      { name: "Areia", hex: "#D6CCC2" },
      { name: "Marfim", hex: "#FAF3E0" },
    ],
  },
  {
    name: "Neutros & Luxo",
    colors: [
      { name: "Obsidiana", hex: "#0F172A" },
      { name: "Preto Ônix", hex: "#09090B" },
      { name: "Grafite", hex: "#1E293B" },
      { name: "Carvão", hex: "#334155" },
      { name: "Chocolate", hex: "#3E2723" },
      { name: "Cinza Prata", hex: "#94A3B8" },
      { name: "Titânio Claro", hex: "#E4ECF7" },
      { name: "Branco Puro", hex: "#FFFFFF" },
    ],
  },
  {
    name: "Metálicos & Pastéis",
    colors: [
      { name: "Ouro Metálico", hex: "#D4AF37" },
      { name: "Prata Metálico", hex: "#C0C7D1" },
      { name: "Bronze Nobre", hex: "#B08D57" },
      { name: "Azul Pastel", hex: "#BFDBFE" },
      { name: "Menta Pastel", hex: "#A7F3D0" },
      { name: "Lavanda Pastel", hex: "#DDD6FE" },
      { name: "Rosa Pastel", hex: "#FBCFE8" },
      { name: "Creme Pastel", hex: "#FEF3C7" },
    ],
  },
];

const ACCENT_COLORS = [
  { name: "Azul Glow", hex: "#38BDF8" },
  { name: "Ouro", hex: "#F59E0B" },
  { name: "Branco", hex: "#FFFFFF" },
  { name: "Esmeralda", hex: "#34D399" },
  { name: "Coral", hex: "#FB7185" },
  { name: "Violeta", hex: "#A78BFA" },
  { name: "Prata", hex: "#CBD5E1" },
  { name: "Preto", hex: "#0F172A" },
];

const COVER_STYLES: Array<{ id: CoverStyleId; label: string }> = [
  { id: "minimalista", label: "Minimalista" },
  { id: "luxuoso", label: "Luxuoso" },
  { id: "moderno", label: "Moderno" },
  { id: "tecnologico", label: "Tecnológico" },
  { id: "religioso", label: "Religioso" },
  { id: "empresarial", label: "Empresarial" },
  { id: "infantil", label: "Infantil" },
  { id: "educativo", label: "Educativo" },
  { id: "academico", label: "Acadêmico" },
  { id: "romantico", label: "Romântico" },
  { id: "cinematografico", label: "Cinematográfico" },
  { id: "realista", label: "Realista" },
  { id: "3d", label: "3D" },
  { id: "ilustrado", label: "Ilustrado" },
  { id: "editorial", label: "Editorial" },
  { id: "elegante", label: "Elegante" },
  { id: "vintage", label: "Vintage" },
  { id: "futurista", label: "Futurista" },
  { id: "fotografico", label: "Fotográfico" },
  { id: "geometric", label: "Geométrico" },
  { id: "gradient", label: "Degradê" },
];

const COVER_FONTS = [
  "Manrope",
  "Playfair Display",
  "Outfit",
  "Merriweather",
  "JetBrains Mono",
];

const COVER_TEXTURES = [
  "Limpa editorial",
  "Papel linho fino",
  "Metálico escovado",
  "Couro fosco premium",
  "Grão cinematográfico",
  "Grade geométrica sutil",
];

const COVER_LIGHTINGS = [
  "Luz de estúdio suave",
  "Brilho dourado de borda",
  "Feixe neon tecnológico",
  "Contraluz dramática",
  "Claridade natural diurna",
];

const COVER_LAYOUTS: Array<{ id: EbookCoverLayoutId; label: string }> = [
  { id: "classic", label: "Clássico" },
  { id: "centered", label: "Centralizado" },
  { id: "bottom", label: "Base" },
  { id: "magazine", label: "Revista" },
];

const COVER_MOODS = [
  "Editorial Luxo Moderno",
  "Sci-Fi Tecnológico",
  "Minimalista Limpo",
  "Cinema / Mistério",
  "Negócios Premium",
  "Ilustração 3D Artística",
];

const COVER_ENGINES: Array<{ key: keyof EbookCoverPrompts; label: string }> = [
  { key: "lunaChatgpt", label: "ChatGPT 6 Luna" },
  { key: "midjourney", label: "Midjourney v7" },
  { key: "flux", label: "Flux Pro" },
  { key: "ideogram", label: "Ideogram v3" },
  { key: "recraft", label: "Recraft v3" },
  { key: "imagen", label: "Imagen / Nano Banana" },
  { key: "leonardo", label: "Leonardo.ai" },
  { key: "firefly", label: "Adobe Firefly" },
];

const QUICK_IDEAS = [
  "Guia prático de Inteligência Artificial para pequenos negócios",
  "Como criar e vender produtos digitais do zero em 30 dias",
  "Produtividade tecnológica: automações que economizam 10h por semana",
];

function isHexLight(hex: string): boolean {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  if (full.length !== 6) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 165;
}

function ebookToMarkdown(ebook: EbookData): string {
  const lines: string[] = [
    `# ${ebook.title}`,
    `### ${ebook.subtitle}`,
    "",
    `**Autor:** ${ebook.author}  `,
    `**Público-alvo:** ${ebook.targetAudience}`,
    "",
    "## Apresentação",
    ebook.summary,
    "",
  ];
  for (const ch of ebook.chapters) {
    lines.push(`## Capítulo ${String(ch.number).padStart(2, "0")}: ${ch.title}`);
    lines.push(`> **Objetivo:** ${ch.objective}`, "");
    for (const p of ch.paragraphs) lines.push(p, "");
    if (ch.callout) lines.push(`> **Ponto-chave:** ${ch.callout}`, "");
    if (ch.keyTakeaways.length) {
      lines.push("### Principais aprendizados");
      for (const item of ch.keyTakeaways) lines.push(`- ${item}`);
      lines.push("");
    }
    if (ch.checklist.length) {
      lines.push("### Checklist prático");
      for (const item of ch.checklist) lines.push(`- [ ] ${item}`);
      lines.push("");
    }
  }
  lines.push("## Conclusão", ebook.conclusion, "");
  if (ebook.actionPlan.length) {
    lines.push("## Plano de Ação");
    ebook.actionPlan.forEach((step, i) => lines.push(`${i + 1}. ${step}`));
  }
  return lines.join("\n");
}

export function EbookStudio({ initialData, onSaved, onOpenPdf, onSendToPhotoStudio }: EbookStudioProps) {
  const [topic, setTopic] = useState("");
  const [customTitle, setCustomTitle] = useState("");
  const [audience, setAudience] = useState("");
  const [author, setAuthor] = useState("A I.A DO DIGITAL");
  const [tone, setTone] = useState("Tecnológico, prático e inspirador");
  const [ebookType, setEbookType] = useState("Guia Prático");
  const [pdfFormat, setPdfFormat] = useState<EbookPdfFormatId>(initialData?.pdfFormat ?? "a4");
  const [coverHex, setCoverHex] = useState(initialData?.customCoverHex ?? "#122A72");
  const [accentHex, setAccentHex] = useState(initialData?.coverAccentHex ?? "#38BDF8");
  const [gradientHex, setGradientHex] = useState(initialData?.coverGradientHex ?? "");
  const [coverStyle, setCoverStyle] = useState<CoverStyleId>(initialData?.coverStyle ?? "moderno");
  const [coverLayout, setCoverLayout] = useState<EbookCoverLayoutId>(initialData?.coverLayout ?? "classic");
  const [coverTagline, setCoverTagline] = useState(initialData?.coverTagline ?? "EDIÇÃO DE COLEÇÃO");
  const [coverFontFamily, setCoverFontFamily] = useState(initialData?.coverFontFamily ?? "Manrope");
  const [coverTexture, setCoverTexture] = useState(initialData?.coverTexture ?? COVER_TEXTURES[0]);
  const [coverLighting, setCoverLighting] = useState(initialData?.coverLighting ?? COVER_LIGHTINGS[0]);
  const [coverElements, setCoverElements] = useState(initialData?.coverElements ?? "");
  const [coverShadowDepth, setCoverShadowDepth] = useState(initialData?.coverShadowDepth ?? 35);
  const [coverViewMode, setCoverViewMode] = useState<"2d" | "3d">(initialData?.coverViewMode ?? "2d");
  const [coverVariationCount, setCoverVariationCount] = useState(1);
  const [chapterCount, setChapterCount] = useState(5);
  const [coverDescription, setCoverDescription] = useState(initialData?.coverDescription ?? "");
  const [coverMood, setCoverMood] = useState(COVER_MOODS[0]);
  const [coverEngine, setCoverEngine] = useState<keyof EbookCoverPrompts>("lunaChatgpt");
  const [coverSvgCode, setCoverSvgCode] = useState(initialData?.coverSvgCode ?? "");
  const [coverImageDataUrl, setCoverImageDataUrl] = useState(initialData?.coverImageDataUrl ?? "");
  const [coverHideOverlayText, setCoverHideOverlayText] = useState(Boolean(initialData?.coverHideOverlayText));
  const [coverPrompts, setCoverPrompts] = useState<EbookCoverPrompts | null>(initialData?.coverPrompts ?? null);
  const [coverNegativePrompt, setCoverNegativePrompt] = useState(initialData?.coverNegativePrompt ?? "");
  const [coverTip, setCoverTip] = useState("");
  const [coverArtDirection, setCoverArtDirection] = useState("");
  const [coverLoading, setCoverLoading] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState("");
  const [showCoverStudio, setShowCoverStudio] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const coverSectionRef = useRef<HTMLDivElement | null>(null);

  const [activeFamily, setActiveFamily] = useState(0);
  const [language, setLanguage] = useState<StudioLanguage>("pt-BR");
  const [profile, setProfile] = useState<GenerationProfileId>("sol");
  const [depth, setDepth] = useState<"essencial" | "completo" | "aprofundado">("completo");
  const [includeExercises, setIncludeExercises] = useState(true);
  const [includeSummary, setIncludeSummary] = useState(true);
  const [includeGlossary, setIncludeGlossary] = useState(false);
  const [loading, setLoading] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [error, setError] = useState("");
  const [ebook, setEbook] = useState<EbookData | null>(initialData ?? null);

  const previewLight = useMemo(() => isHexLight(coverHex), [coverHex]);
  const svgPreviewUri = useMemo(() => {
    if (!coverSvgCode) return "";
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(coverSvgCode)}`;
  }, [coverSvgCode]);

  const applyCoverChange = (
    patch: Partial<
      Pick<
        EbookData,
        | "customCoverHex"
        | "coverAccentHex"
        | "coverGradientHex"
        | "coverStyle"
        | "coverLayout"
        | "coverTagline"
        | "coverFontFamily"
        | "coverTexture"
        | "coverLighting"
        | "coverElements"
        | "coverShadowDepth"
        | "coverViewMode"
        | "coverDescription"
        | "coverSvgCode"
        | "coverImageDataUrl"
        | "coverHideOverlayText"
        | "coverPrompts"
        | "coverNegativePrompt"
        | "pdfFormat"
      >
    >,
  ) => {
    if (patch.customCoverHex !== undefined) setCoverHex(patch.customCoverHex);
    if (patch.coverAccentHex !== undefined) setAccentHex(patch.coverAccentHex);
    if (patch.coverGradientHex !== undefined) setGradientHex(patch.coverGradientHex);
    if (patch.coverStyle !== undefined) setCoverStyle(patch.coverStyle);
    if (patch.coverLayout !== undefined) setCoverLayout(patch.coverLayout);
    if (patch.coverTagline !== undefined) setCoverTagline(patch.coverTagline);
    if (patch.coverFontFamily !== undefined) setCoverFontFamily(patch.coverFontFamily);
    if (patch.coverTexture !== undefined) setCoverTexture(patch.coverTexture);
    if (patch.coverLighting !== undefined) setCoverLighting(patch.coverLighting);
    if (patch.coverElements !== undefined) setCoverElements(patch.coverElements);
    if (patch.coverShadowDepth !== undefined) setCoverShadowDepth(patch.coverShadowDepth);
    if (patch.coverViewMode !== undefined) setCoverViewMode(patch.coverViewMode);
    if (patch.coverDescription !== undefined) setCoverDescription(patch.coverDescription);
    if (patch.coverSvgCode !== undefined) setCoverSvgCode(patch.coverSvgCode);
    if (patch.coverImageDataUrl !== undefined) setCoverImageDataUrl(patch.coverImageDataUrl);
    if (patch.coverHideOverlayText !== undefined) setCoverHideOverlayText(Boolean(patch.coverHideOverlayText));
    if (patch.coverPrompts !== undefined) setCoverPrompts(patch.coverPrompts || null);
    if (patch.coverNegativePrompt !== undefined) setCoverNegativePrompt(patch.coverNegativePrompt || "");
    if (patch.pdfFormat !== undefined) setPdfFormat(patch.pdfFormat);
    if (ebook) {
      const updated: EbookData = {
        ...ebook,
        coverTheme: "custom",
        ...patch,
      };
      setEbook(updated);
      onSaved(updated);
    }
  };

  const handleElaborateCover = async () => {
    const desc =
      coverDescription.trim() ||
      topic.trim() ||
      ebook?.title ||
      `Capa editorial profissional no estilo ${COVER_STYLES.find((s) => s.id === coverStyle)?.label || coverStyle}`;
    setCoverLoading(true);
    setError("");
    const nextSeed = `${coverVariationCount}-${Date.now()}-${Math.floor(Math.random() * 9999)}`;
    setCoverVariationCount((c) => c + 1);
    const styleLabel = COVER_STYLES.find((s) => s.id === coverStyle)?.label || coverStyle;
    try {
      const data = await safeFetchJson<EbookCoverResult>("/api/ai/ebook-cover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        timeoutMs: 120000,
        body: JSON.stringify({
          title: ebook?.title || customTitle.trim() || topic.trim() || "Seu Novo Ebook Digital",
          subtitle: ebook?.subtitle || "",
          author: ebook?.author || author || "A I.A DO DIGITAL",
          coverDescription: desc,
          visualMood: coverMood,
          coverStyleName: styleLabel,
          coverTexture,
          coverLighting,
          coverElements,
          coverFontFamily,
          variationSeed: nextSeed,
          coverHex,
          accentHex,
          pdfFormat,
          coverEngine:
            coverEngine === "lunaChatgpt"
              ? "luna"
              : coverEngine === "midjourney"
              ? "midjourney"
              : coverEngine === "flux"
              ? "flux"
              : coverEngine === "ideogram"
              ? "ideogram"
              : "global",
          language,
        }),
      });
      setCoverTip(data.typographyTip || "");
      setCoverArtDirection(data.artDirection || "");
      applyCoverChange({
        coverDescription: desc,
        coverSvgCode: data.svgArt || "",
        coverPrompts: data.coverPrompts,
        coverNegativePrompt: data.negativePrompt || "",
        coverTagline: data.suggestedTagline || coverTagline,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao elaborar capa com IA.");
    } finally {
      setCoverLoading(false);
    }
  };

  const handleUploadCoverImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Envie um arquivo de imagem válido (PNG, JPG ou WebP).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = typeof reader.result === "string" ? reader.result : "";
      if (!rawUrl) return;
      const img = new Image();
      img.onload = () => {
        const maxW = 1120;
        const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          try {
            const compressed = canvas.toDataURL("image/jpeg", 0.85);
            applyCoverChange({ coverImageDataUrl: compressed });
            return;
          } catch {
            // fallback to original data URL
          }
        }
        applyCoverChange({ coverImageDataUrl: rawUrl });
      };
      img.onerror = () => applyCoverChange({ coverImageDataUrl: rawUrl });
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleCopyCoverPrompt = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPrompt(id);
      window.setTimeout(() => setCopiedPrompt(""), 1600);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      setError("Informe o tema do ebook para começar.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await safeFetchJson<Omit<EbookData, "id">>("/api/ai/ebook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        timeoutMs: 120000,
        body: JSON.stringify({
          topic: topic.trim(),
          audience: audience.trim(),
          author: author.trim(),
          tone: tone.trim(),
          ebookType,
          chapterCount,
          coverTheme: "custom",
          language,
          profile,
          depth,
          includeExercises,
          includeSummary,
          includeGlossary,
        }),
      });
      const generated: EbookData = {
        ...data,
        title: customTitle.trim() || data.title,
        id: `ebook-${Date.now()}`,
        coverTheme: "custom",
        customCoverHex: coverHex,
        coverAccentHex: accentHex,
        coverGradientHex: gradientHex || undefined,
        coverStyle,
        coverLayout,
        coverTagline,
        coverFontFamily,
        coverTexture,
        coverLighting,
        coverElements,
        coverShadowDepth,
        coverViewMode,
        coverDescription,
        coverSvgCode: coverSvgCode || undefined,
        coverImageDataUrl: coverImageDataUrl || undefined,
        coverHideOverlayText,
        coverPrompts: coverPrompts || undefined,
        coverNegativePrompt: coverNegativePrompt || undefined,
        pdfFormat,
      };
      setEbook(generated);
      setShowCoverStudio(true);
      onSaved(generated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao conectar com a IA.");
    } finally {
      setLoading(false);
    }
  };

  const buildPdfWithCover = async (target: EbookData): Promise<Blob> => {
    let finalCoverImage = coverImageDataUrl || target.coverImageDataUrl || "";
    if (!finalCoverImage && coverSvgCode) {
      const dims: [number, number] =
        pdfFormat === "square" ? [1200, 1200] : pdfFormat === "book" ? [1000, 1500] : [1120, 1584];
      const rasterized = await rasterizeSvgToDataUrl(coverSvgCode, dims[0], dims[1]);
      if (rasterized) finalCoverImage = rasterized;
    }
    return generateEbookPdfBlob({
      ...target,
      coverTheme: "custom",
      customCoverHex: coverHex,
      coverAccentHex: accentHex,
      coverGradientHex: gradientHex || undefined,
      coverStyle,
      coverLayout,
      coverTagline,
      coverFontFamily,
      coverTexture,
      coverLighting,
      coverElements,
      coverShadowDepth,
      coverImageDataUrl: finalCoverImage || undefined,
      coverHideOverlayText,
      pdfFormat,
    });
  };

  const renderCoverToPngDataUrl = async (): Promise<string> => {
    const w = pdfFormat === "square" ? 1200 : 1120;
    const h = pdfFormat === "square" ? 1200 : 1584;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";

    if (gradientHex || coverStyle === "gradient") {
      const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
      g.addColorStop(0, coverHex);
      g.addColorStop(1, gradientHex || "#090d16");
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = coverHex;
    }
    ctx.fillRect(0, 0, w, h);

    const artSrc = coverImageDataUrl || (coverSvgCode ? await rasterizeSvgToDataUrl(coverSvgCode, w, h) : "");
    if (artSrc) {
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, w, h);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = artSrc;
      });
      if (!coverHideOverlayText) {
        ctx.fillStyle = "rgba(8, 17, 32, 0.42)";
        ctx.fillRect(0, 0, w, h);
      }
    }

    if (!coverHideOverlayText) {
      const pad = 96;
      ctx.fillStyle = accentHex;
      const isCentered = coverLayout === "centered";
      const textX = isCentered ? w / 2 : pad;
      ctx.textAlign = isCentered ? "center" : "left";

      ctx.fillRect(isCentered ? w / 2 - 64 : pad, coverLayout === "bottom" ? h - 540 : 280, 128, 7);

      ctx.fillStyle = previewLight && !artSrc ? "#0F172A" : "#FFFFFF";
      ctx.font = `800 72px ${coverFontFamily}, sans-serif`;
      const words = previewTitle.split(" ");
      let line = "";
      let y = coverLayout === "bottom" ? h - 460 : coverLayout === "centered" ? h * 0.42 : 360;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > w - pad * 2) {
          ctx.fillText(line, textX, y);
          line = word;
          y += 84;
        } else {
          line = test;
        }
      }
      if (line) {
        ctx.fillText(line, textX, y);
        y += 66;
      }

      ctx.globalAlpha = 0.86;
      ctx.font = `500 32px ${coverFontFamily}, sans-serif`;
      ctx.fillText(previewSubtitle.slice(0, 82), textX, y + 10);

      ctx.globalAlpha = 1;
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad, h - 180);
      ctx.lineTo(w - pad, h - 180);
      ctx.stroke();

      ctx.font = `700 34px ${coverFontFamily}, sans-serif`;
      ctx.fillText(previewAuthor, textX, h - 125);
    }

    return canvas.toDataURL("image/png");
  };

  const handleDownloadCoverPng = async () => {
    setExportingPng(true);
    try {
      const dataUrl = await renderCoverToPngDataUrl();
      if (!dataUrl) return;
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      downloadBlob(blob, getSafeFilename(`${previewTitle}-capa`, "png"));
    } finally {
      setExportingPng(false);
    }
  };

  const handleSendCoverToPhotoStudio = async () => {
    if (!onSendToPhotoStudio) return;
    setExportingPng(true);
    try {
      const dataUrl = await renderCoverToPngDataUrl();
      if (!dataUrl) return;
      onSendToPhotoStudio({
        id: `cover-${Date.now()}`,
        title: `Capa - ${previewTitle}`,
        mediaType: "image",
        dataUrl,
        target: "photo_studio",
      });
    } finally {
      setExportingPng(false);
    }
  };

  const handleOpenPdf = async () => {
    if (!ebook || exportingPdf) return;
    setExportingPdf(true);
    setError("");
    try {
      const blob = await buildPdfWithCover(ebook);
      onOpenPdf(blob, getSafeFilename(ebook.title, "pdf"), ebook.title);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao montar o PDF do ebook.");
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!ebook || exportingPdf) return;
    setExportingPdf(true);
    setError("");
    try {
      const blob = await buildPdfWithCover(ebook);
      downloadBlob(blob, getSafeFilename(ebook.title, "pdf"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao baixar o PDF do ebook.");
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDownloadMarkdown = () => {
    if (!ebook) return;
    downloadBlob(
      new Blob([ebookToMarkdown(ebook)], { type: "text/markdown;charset=utf-8" }),
      getSafeFilename(ebook.title, "md")
    );
  };

  const previewTitle = ebook?.title || customTitle.trim() || topic.trim() || "Seu Novo Ebook Digital";
  const previewSubtitle = ebook?.subtitle || "Personalize estilo, cores, fonte, textura e mockup 3D";
  const previewAuthor = ebook?.author || author || "A I.A DO DIGITAL";

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleGenerate}
        className="overflow-hidden rounded-3xl border border-[#e4ebf5] bg-white text-[#081120] shadow-xs"
      >
        {/* Exact header matching Screenshot 10 */}
        <div className="px-6 pt-6 pb-2">
          <h2 className="font-display text-2xl font-extrabold text-[#081120]">
            Criar ebook com IA
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#5b6d87]">
            Tema, público, sumário, capítulos, introdução, conclusão e sugestões de capa. Revise tudo e exporte em PDF.
          </p>
        </div>

        <div className="space-y-4 p-6 pt-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="ebook-topic" className="block text-sm font-semibold text-[#081120]">
                Tema
              </label>
              <button
                type="button"
                disabled={enhancing || !topic.trim()}
                onClick={async () => {
                  setEnhancing(true);
                  setError("");
                  try {
                    const data = await safeFetchJson<{ enhanced: string }>("/api/ai/enhance", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ text: topic.trim(), tool: "ebook completo", language }),
                    });
                    if (data.enhanced) setTopic(data.enhanced);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Erro ao aprimorar tema.");
                  } finally {
                    setEnhancing(false);
                  }
                }}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#0b3ba8] hover:underline disabled:opacity-45"
              >
                {enhancing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                {enhancing ? "Aprimorando..." : "Melhorar ideia"}
              </button>
            </div>
            <input
              id="ebook-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Ex.: como divulgar um pequeno negócio"
              className="mt-1.5 w-full rounded-full border border-[#dbe6f5] bg-white px-4 py-3 text-sm text-[#081120] placeholder:text-[#7c8da6] focus:border-[#0b3ba8] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="ebook-custom-title" className="block text-sm font-semibold text-[#081120]">
              Título (opcional)
            </label>
            <input
              id="ebook-custom-title"
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              className="mt-1.5 w-full rounded-full border border-[#dbe6f5] bg-white px-4 py-3 text-sm text-[#081120] placeholder:text-[#7c8da6] focus:border-[#0b3ba8] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="ebook-audience-top" className="block text-sm font-semibold text-[#081120]">
              Público-alvo
            </label>
            <input
              id="ebook-audience-top"
              type="text"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="Ex.: donos de lojas de bairro"
              className="mt-1.5 w-full rounded-full border border-[#dbe6f5] bg-white px-4 py-3 text-sm text-[#081120] placeholder:text-[#7c8da6] focus:border-[#0b3ba8] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full cursor-pointer rounded-2xl bg-[#0b3ba8] px-7 py-3.5 text-sm font-bold uppercase tracking-wide text-white transition-colors hover:bg-[#092f87] disabled:opacity-60"
          >
            {loading ? (
              <span className="inline-flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                CRIANDO ESTRUTURA DO EBOOK...
              </span>
            ) : (
              "CRIAR ESTRUTURA DO EBOOK"
            )}
          </button>

          {/* Toggle for advanced cover & PDF studio */}
          <button
            type="button"
            onClick={() => setShowCoverStudio((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-[#e4ebf5] bg-[#f8fbff] px-4 py-3 text-xs font-semibold text-[#334155]"
          >
            <span>Personalizar capa ilimitada, cores, capítulos e formato do PDF</span>
            <ChevronDown
              className={`h-4 w-4 text-[#0b3ba8] transition-transform ${showCoverStudio ? "rotate-180" : ""}`}
            />
          </button>

          <div ref={coverSectionRef} className={showCoverStudio ? "space-y-5" : "hidden"}>
            <div className="flex flex-wrap gap-2">
              {QUICK_IDEAS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => setTopic(idea)}
                  className="cursor-pointer rounded-full border border-[#dbe6f5] bg-white px-3 py-1 text-xs text-[#475569] hover:border-[#0b3ba8]/50 hover:text-[#081120]"
                >
                  {idea}
                </button>
              ))}
            </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="ebook-author" className="block text-xs font-semibold text-[#081120]">
                Autor(a)
              </label>
              <input
                id="ebook-author"
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-sm text-[#081120] focus:border-[#0b3ba8] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ebook-audience" className="block text-xs font-semibold text-[#081120]">
                Público-alvo
              </label>
              <input
                id="ebook-audience"
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-sm text-[#081120] focus:border-[#0b3ba8] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ebook-type" className="block text-xs font-semibold text-[#081120]">
                Tipo de ebook
              </label>
              <select
                id="ebook-type"
                value={ebookType}
                onChange={(e) => setEbookType(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-sm text-[#081120]"
              >
                <option value="Guia Prático">Guia Prático</option>
                <option value="Manual Passo a Passo">Manual Passo a Passo</option>
                <option value="Storytelling / Inspiracional">Storytelling / Inspiracional</option>
                <option value="Estudo / Pesquisa">Estudo / Pesquisa</option>
                <option value="Workbook com Exercícios">Workbook com Exercícios</option>
                <option value="Mini-Curso Completo">Mini-Curso Completo</option>
              </select>
            </div>

            <div>
              <label htmlFor="ebook-format" className="block text-xs font-semibold text-[#081120]">
                Formato do PDF
              </label>
              <select
                id="ebook-format"
                value={pdfFormat}
                onChange={(e) => applyCoverChange({ pdfFormat: e.target.value as EbookPdfFormatId })}
                className="mt-1.5 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-sm text-[#081120]"
              >
                <option value="a4">A4 Padrão (210 × 297 mm)</option>
                <option value="book">Livro 6×9" (Amazon KDP)</option>
                <option value="square">Quadrado (210 × 210 mm)</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="ebook-tone" className="block text-xs font-semibold text-[#081120]">
                Tom de escrita
              </label>
              <select
                id="ebook-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-sm text-[#081120]"
              >
                <option value="Tecnológico, prático e inspirador">Tecnológico e prático</option>
                <option value="Didático para iniciantes">Didático para iniciantes</option>
                <option value="Executivo e estratégico">Executivo e estratégico</option>
                <option value="Direto, comercial e persuasivo">Direto e comercial</option>
                <option value="Acolhedor e humano">Acolhedor e humano</option>
              </select>
            </div>

            <div>
              <label htmlFor="ebook-profile" className="block text-xs font-semibold text-[#081120]">
                Estilo criativo da IA
              </label>
              <select
                id="ebook-profile"
                value={profile}
                onChange={(e) => setProfile(e.target.value as GenerationProfileId)}
                className="mt-1.5 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-sm text-[#081120]"
              >
                <option value="sol">Sol — Criativo & Magnético</option>
                <option value="luna">Luna — Estratégico & Analítico</option>
                <option value="gemini">Gemini Cinema — Visual & Dinâmico</option>
                <option value="editorial">Editorial Best-Seller</option>
                <option value="impacto">Alta Conversão</option>
                <option value="profundo">Profundo e analítico</option>
              </select>
            </div>

            <div>
              <label htmlFor="ebook-depth" className="block text-xs font-semibold text-[#081120]">
                Profundidade / Idioma
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <select
                  id="ebook-depth"
                  value={depth}
                  onChange={(e) => setDepth(e.target.value as "essencial" | "completo" | "aprofundado")}
                  className="w-full rounded-xl border border-[#dbe6f5] bg-white px-2 py-2 text-xs text-[#081120]"
                >
                  <option value="essencial">Essencial</option>
                  <option value="completo">Completo</option>
                  <option value="aprofundado">Profundo</option>
                </select>
                <select
                  aria-label="Idioma"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as StudioLanguage)}
                  className="w-full rounded-xl border border-[#dbe6f5] bg-white px-2 py-2 text-xs text-[#081120]"
                >
                  <option value="pt-BR">PT-BR</option>
                  <option value="en">EN</option>
                  <option value="es">ES</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="ebook-chapters" className="flex items-center justify-between text-xs font-semibold text-[#081120]">
                <span>Capítulos</span>
                <span className="font-mono-tech text-[#0b3ba8]">{chapterCount}</span>
              </label>
              <input
                id="ebook-chapters"
                type="range"
                min={3}
                max={14}
                value={chapterCount}
                onChange={(e) => setChapterCount(Number(e.target.value))}
                className="mt-3 w-full accent-[#0b3ba8]"
              />
            </div>
          </div>

          {/* WORLDWIDE CLICKABLE COVER COLOR STUDIO + LIVE MINI PREVIEW */}
          <div className="grid gap-6 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-5 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Palette className="h-4 w-4 text-[#0b3ba8]" />
                  <h3 className="font-display text-sm font-bold text-[#081120]">
                    Paleta Global da Capa (clique em qualquer cor do mundo)
                  </h3>
                </div>

                {/* Custom Full-Spectrum Color Wheel + HEX input */}
                <div className="flex items-center gap-2 rounded-full border border-[#dbe6f5] bg-white px-2.5 py-1">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(coverHex) ? coverHex : "#122A72"}
                    onChange={(e) => applyCoverChange({ customCoverHex: e.target.value.toUpperCase() })}
                    aria-label="Escolher qualquer cor do mundo para a capa"
                    className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <input
                    type="text"
                    value={coverHex}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setCoverHex(val);
                      if (/^#[0-9A-F]{6}$/.test(val)) applyCoverChange({ customCoverHex: val });
                    }}
                    maxLength={7}
                    aria-label="Código HEX da cor da capa"
                    className="w-20 bg-transparent font-mono-tech text-xs font-semibold text-[#081120] focus:outline-none"
                  />
                </div>
              </div>

              {/* Color family tabs */}
              <div className="flex flex-wrap gap-1.5">
                {GLOBAL_COLOR_FAMILIES.map((fam, idx) => (
                  <button
                    key={fam.name}
                    type="button"
                    onClick={() => setActiveFamily(idx)}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      activeFamily === idx
                        ? "border-[#0b3ba8] bg-[#0b3ba8] text-white"
                        : "border-[#dbe6f5] bg-white text-[#52627a] hover:text-[#081120]"
                    }`}
                  >
                    {fam.name}
                  </button>
                ))}
              </div>

              {/* Clickable swatches grid */}
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {GLOBAL_COLOR_FAMILIES[activeFamily].colors.map((c) => {
                  const selected = coverHex.toUpperCase() === c.hex.toUpperCase();
                  const light = isHexLight(c.hex);
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => applyCoverChange({ customCoverHex: c.hex })}
                      title={`${c.name} (${c.hex})`}
                      className={`group flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-1.5 transition-all ${
                        selected
                          ? "border-[#0b3ba8] bg-white ring-2 ring-[#0b3ba8]/30"
                          : "border-transparent hover:border-[#dbe6f5] hover:bg-white"
                      }`}
                    >
                      <span
                        className="flex h-9 w-full items-center justify-center rounded-lg border border-black/10"
                        style={{ backgroundColor: c.hex }}
                      >
                        {selected && (
                          <Check className={`h-4 w-4 ${light ? "text-slate-900" : "text-white"}`} />
                        )}
                      </span>
                      <span className="max-w-full truncate text-[10px] font-medium text-[#081120]">
                        {c.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Accent color + Cover style */}
              <div className="grid gap-4 border-t border-[#dbe6f5] pt-4 sm:grid-cols-2">
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#081120]">
                    Cor de destaque / detalhes
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {ACCENT_COLORS.map((ac) => (
                      <button
                        key={ac.hex}
                        type="button"
                        onClick={() => applyCoverChange({ coverAccentHex: ac.hex })}
                        title={ac.name}
                        className={`h-7 w-7 cursor-pointer rounded-full border-2 transition-transform hover:scale-110 ${
                          accentHex.toUpperCase() === ac.hex.toUpperCase()
                            ? "border-[#0b3ba8] scale-110"
                            : "border-black/15"
                        }`}
                        style={{ backgroundColor: ac.hex }}
                      />
                    ))}
                    <input
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(accentHex) ? accentHex : "#38BDF8"}
                      onChange={(e) => applyCoverChange({ coverAccentHex: e.target.value.toUpperCase() })}
                      aria-label="Cor de destaque personalizada"
                      className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold text-[#081120]">
                    Estilo visual da capa ({COVER_STYLES.length} estilos disponíveis)
                  </p>
                  <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto pr-1">
                    {COVER_STYLES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => applyCoverChange({ coverStyle: st.id })}
                        className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          coverStyle === st.id
                            ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                            : "border-[#dbe6f5] bg-white text-[#52627a] hover:text-[#081120]"
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Extended controls: Gradient, Font, Texture, Lighting, Visual Elements, Shadow */}
              <div className="grid gap-3 border-t border-[#dbe6f5] pt-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#081120]">
                    Segunda cor (Degradê opcional)
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(gradientHex) ? gradientHex : "#081120"}
                      onChange={(e) => applyCoverChange({ coverGradientHex: e.target.value.toUpperCase() })}
                      className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <span className="font-mono-tech text-[11px] text-[#5b6d87]">
                      {gradientHex || "Sólida"}
                    </span>
                    {gradientHex && (
                      <button
                        type="button"
                        onClick={() => applyCoverChange({ coverGradientHex: "" })}
                        className="cursor-pointer text-[11px] font-semibold text-[#0b3ba8] hover:underline"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#081120]">
                    Tipografia da capa
                  </label>
                  <select
                    value={coverFontFamily}
                    onChange={(e) => applyCoverChange({ coverFontFamily: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-xs text-[#081120]"
                  >
                    {COVER_FONTS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#081120]">
                    Textura & Acabamento
                  </label>
                  <select
                    value={coverTexture}
                    onChange={(e) => applyCoverChange({ coverTexture: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-xs text-[#081120]"
                  >
                    {COVER_TEXTURES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#081120]">
                    Iluminação
                  </label>
                  <select
                    value={coverLighting}
                    onChange={(e) => applyCoverChange({ coverLighting: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-xs text-[#081120]"
                  >
                    {COVER_LIGHTINGS.map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#081120]">
                    Elementos visuais na capa
                  </label>
                  <input
                    type="text"
                    value={coverElements}
                    onChange={(e) => applyCoverChange({ coverElements: e.target.value })}
                    placeholder="Ex.: luz dourada, livro aberto, ondas"
                    className="mt-1 w-full rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-xs text-[#081120]"
                  />
                </div>

                <div>
                  <label className="flex items-center justify-between text-[11px] font-semibold text-[#081120]">
                    <span>Profundidade de sombra</span>
                    <span className="font-mono-tech text-[#0b3ba8]">{coverShadowDepth}%</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={coverShadowDepth}
                    onChange={(e) => applyCoverChange({ coverShadowDepth: Number(e.target.value) })}
                    className="mt-2 w-full accent-[#0b3ba8]"
                  />
                </div>
              </div>
            </div>

            {/* Live interactive Cover Preview with 2D / 3D Book Mockup toggle */}
            <div className="flex flex-col items-center justify-center lg:col-span-4">
              <div className="mb-3 inline-flex rounded-xl border border-[#dbe6f5] bg-white p-1">
                <button
                  type="button"
                  onClick={() => applyCoverChange({ coverViewMode: "2d" })}
                  className={`cursor-pointer rounded-lg px-3 py-1 text-[11px] font-semibold ${
                    coverViewMode === "2d" ? "bg-[#0b3ba8] text-white" : "text-[#475569]"
                  }`}
                >
                  Capa Plana 2D
                </button>
                <button
                  type="button"
                  onClick={() => applyCoverChange({ coverViewMode: "3d" })}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-semibold ${
                    coverViewMode === "3d" ? "bg-[#0b3ba8] text-white" : "text-[#475569]"
                  }`}
                >
                  <Box className="h-3 w-3" />
                  Mockup 3D
                </button>
              </div>

              <div className="relative flex items-center justify-center" style={{ perspective: "900px" }}>
                <div
                  className={`relative flex w-[236px] flex-col overflow-hidden rounded-2xl p-5 transition-all duration-300 ${
                    pdfFormat === "square" ? "aspect-square" : "aspect-[3/4]"
                  } ${
                    coverLayout === "bottom"
                      ? "justify-end"
                      : coverLayout === "centered"
                      ? "justify-center text-center"
                      : "justify-between"
                  }`}
                  style={{
                    background:
                      gradientHex || coverStyle === "gradient"
                        ? `linear-gradient(155deg, ${coverHex}, ${gradientHex || "#090d16"})`
                        : coverHex,
                    color: coverImageDataUrl || svgPreviewUri ? "#FFFFFF" : previewLight ? "#0F172A" : "#FFFFFF",
                    fontFamily: `${coverFontFamily}, sans-serif`,
                    transform:
                      coverViewMode === "3d"
                        ? "rotateY(-18deg) rotateX(4deg)"
                        : "none",
                    boxShadow:
                      coverViewMode === "3d"
                        ? `18px 20px ${Math.max(16, Math.round(coverShadowDepth * 0.6))}px rgba(8, 17, 32, 0.35), -8px 0 0 rgba(15, 23, 42, 0.32)`
                        : `0 16px ${Math.max(12, Math.round(coverShadowDepth * 0.5))}px rgba(8, 17, 32, 0.22)`,
                  }}
                >
                  {(coverImageDataUrl || svgPreviewUri) && (
                    <img
                      src={coverImageDataUrl || svgPreviewUri}
                      alt="Prévia da arte da capa"
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                    />
                  )}
                  {(coverImageDataUrl || svgPreviewUri) && !coverHideOverlayText && (
                    <div className="pointer-events-none absolute inset-0 bg-slate-950/45" />
                  )}

                  {!coverImageDataUrl && !svgPreviewUri && (coverStyle === "modern" || coverStyle === "moderno" || coverStyle === "empresarial") && (
                    <div
                      className="absolute inset-y-0 left-0 w-2.5"
                      style={{ backgroundColor: accentHex }}
                    />
                  )}
                  {!coverImageDataUrl && !svgPreviewUri && (coverStyle === "editorial" || coverStyle === "luxuoso" || coverStyle === "elegante") && (
                    <div
                      className="pointer-events-none absolute inset-2.5 rounded-lg border"
                      style={{ borderColor: accentHex }}
                    />
                  )}
                  {!coverImageDataUrl && !svgPreviewUri && (coverStyle === "geometric" || coverStyle === "tecnologico" || coverStyle === "futurista" || coverStyle === "3d") && (
                    <div
                      className="pointer-events-none absolute -right-10 -bottom-10 h-32 w-32 rounded-full border-2 opacity-40"
                      style={{ borderColor: accentHex }}
                    />
                  )}

                  {!coverHideOverlayText && (
                    <>
                      <div className={`relative z-10 ${coverLayout === "bottom" ? "mb-4" : ""}`}>
                        <p className="font-mono-tech text-[9px] font-bold uppercase tracking-wider opacity-85">
                          {coverTagline || "EDIÇÃO DE COLEÇÃO"}
                        </p>
                        <div
                          className={`mt-2.5 h-1 w-9 rounded-full ${coverLayout === "centered" ? "mx-auto" : ""}`}
                          style={{ backgroundColor: accentHex }}
                        />
                        <h4
                          className={`mt-3 line-clamp-3 font-extrabold leading-tight ${
                            coverLayout === "magazine" ? "text-xl" : "text-lg"
                          }`}
                        >
                          {previewTitle}
                        </h4>
                        <p className="mt-2 line-clamp-2 text-[10px] leading-relaxed opacity-85">
                          {previewSubtitle}
                        </p>
                      </div>

                      <div
                        className={`relative z-10 border-t pt-2.5 text-[10px] ${
                          coverLayout === "centered" ? "mt-5" : ""
                        }`}
                        style={{ borderColor: `${accentHex}66` }}
                      >
                        <p className="font-bold">{previewAuthor}</p>
                        <p className="opacity-80">
                          {chapterCount} capítulos · {pdfFormat.toUpperCase()}
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <p className="mt-3 font-mono-tech text-[10px] text-[var(--muted-foreground)]">
                {coverImageDataUrl
                  ? "Capa enviada · pronta para PDF/PNG"
                  : svgPreviewUri
                  ? `Arte IA variação #${coverVariationCount} · ilimitada`
                  : `Prévia ao vivo · ${coverHex}`}
              </p>

              <div className="mt-2.5 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  disabled={exportingPng}
                  onClick={handleDownloadCoverPng}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#dbe6f5] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#081120] hover:bg-[#f4f8fd]"
                >
                  <Download className="h-3 w-3 text-[#0b3ba8]" />
                  Baixar Capa .PNG
                </button>
                {onSendToPhotoStudio && (
                  <button
                    type="button"
                    disabled={exportingPng}
                    onClick={handleSendCoverToPhotoStudio}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#dfeefd] px-3 py-1.5 text-[11px] font-semibold text-[#0b3ba8] hover:bg-[#cfe5fb]"
                  >
                    <Wand2 className="h-3 w-3" />
                    Editar no Estúdio de Fotografia
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* ELABORATED COVER LAB — ChatGPT 6 Luna + Image AI Prompts + SVG Cover + Upload */}
          <div className="space-y-4 rounded-2xl border border-[var(--primary)]/25 bg-[var(--muted)]/35 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-[var(--ai-cyan)]" />
                <div>
                  <h3 className="font-display text-sm font-bold text-[var(--foreground)]">
                    Elaborar Capa com IA (ChatGPT 6 Luna & IAs de Imagem)
                  </h3>
                  <p className="text-[11px] text-[var(--muted-foreground)]">
                    Descreva sua capa ideal: geramos a arte de fundo no PDF + prompts prontos para ChatGPT 6 Luna, Midjourney, Flux, Ideogram e mais.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={coverLoading}
                onClick={handleElaborateCover}
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-[#0b3ba8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#092f87] disabled:opacity-60"
              >
                {coverLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Gerando capa única...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" />
                    {coverSvgCode ? "Gerar Nova Capa Única (Ilimitado)" : "Criar Capa Ilimitada com IA"}
                  </>
                )}
              </button>
            </div>

            <div className="grid gap-4 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                <div>
                  <label htmlFor="cover-desc" className="block text-xs font-semibold text-[var(--foreground)]">
                    Descreva como você imagina a capa
                  </label>
                  <textarea
                    id="cover-desc"
                    value={coverDescription}
                    onChange={(e) => setCoverDescription(e.target.value)}
                    rows={3}
                    placeholder="Ex: Um horizonte futurista com luz dourada e linhas geométricas azuis, símbolo de cérebro digital minimalista, clima de livro best-seller de tecnologia..."
                    className="mt-1.5 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3.5 py-2.5 text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--ai-cyan)] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {COVER_MOODS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setCoverMood(m)}
                      className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        coverMood === m
                          ? "border-[var(--ai-cyan)] bg-[var(--accent)] text-[var(--primary)]"
                          : "border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 lg:col-span-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cover-tagline" className="block text-[11px] font-semibold text-[var(--foreground)]">
                      Selo do topo
                    </label>
                    <input
                      id="cover-tagline"
                      type="text"
                      value={coverTagline}
                      onChange={(e) => applyCoverChange({ coverTagline: e.target.value })}
                      placeholder="EDIÇÃO ESPECIAL"
                      className="mt-1 w-full rounded-lg border border-[var(--input)] bg-[var(--background)] px-2.5 py-1.5 text-xs text-[var(--foreground)] focus:border-[var(--ai-cyan)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="cover-layout" className="block text-[11px] font-semibold text-[var(--foreground)]">
                      Layout do texto
                    </label>
                    <select
                      id="cover-layout"
                      value={coverLayout}
                      onChange={(e) => applyCoverChange({ coverLayout: e.target.value as EbookCoverLayoutId })}
                      className="mt-1 w-full rounded-lg border border-[var(--input)] bg-[var(--background)] px-2.5 py-1.5 text-xs text-[var(--foreground)]"
                    >
                      {COVER_LAYOUTS.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--card)] p-3">
                  <p className="text-[11px] font-semibold text-[var(--foreground)]">
                    Ou envie sua capa gerada no ChatGPT / Midjourney / Flux
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleUploadCoverImage}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--primary)] bg-[var(--accent)] px-3 py-1.5 text-[11px] font-semibold text-[var(--primary)]"
                    >
                      <Upload className="h-3 w-3" />
                      Enviar imagem da capa
                    </button>
                    {(coverImageDataUrl || coverSvgCode) && (
                      <button
                        type="button"
                        onClick={() => applyCoverChange({ coverImageDataUrl: "", coverSvgCode: "" })}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] px-2.5 py-1.5 text-[11px] text-[var(--muted-foreground)] hover:text-red-500"
                      >
                        <Trash2 className="h-3 w-3" />
                        Limpar arte
                      </button>
                    )}
                  </div>
                  {(coverImageDataUrl || coverSvgCode) && (
                    <label className="mt-2.5 inline-flex cursor-pointer items-center gap-2 text-[11px] text-[var(--muted-foreground)]">
                      <input
                        type="checkbox"
                        checked={coverHideOverlayText}
                        onChange={(e) => applyCoverChange({ coverHideOverlayText: e.target.checked })}
                        className="accent-[var(--primary)]"
                      />
                      A imagem já contém o título (ocultar texto sobreposto no PDF)
                    </label>
                  )}
                </div>
              </div>
            </div>

            {/* Generated prompts for ChatGPT 6 Luna & all image AI models */}
            {coverPrompts && (
              <div className="space-y-3 border-t border-[var(--border)] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[var(--foreground)]">
                    Prompts prontos para copiar por IA de imagem:
                  </p>
                  {coverArtDirection && (
                    <span className="text-[11px] text-[var(--muted-foreground)]">{coverArtDirection}</span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {COVER_ENGINES.map((eng) => (
                    <button
                      key={eng.key}
                      type="button"
                      onClick={() => setCoverEngine(eng.key)}
                      className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                        coverEngine === eng.key
                          ? "ai-btn-glow text-white"
                          : "border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                      }`}
                    >
                      {eng.label}
                    </button>
                  ))}
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[11px] font-bold text-[var(--ai-cyan)]">
                      {COVER_ENGINES.find((e) => e.key === coverEngine)?.label}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyCoverPrompt(coverPrompts[coverEngine] || "", `prompt-${coverEngine}`)
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--primary)] bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold text-[var(--primary)]"
                    >
                      {copiedPrompt === `prompt-${coverEngine}` ? (
                        <>
                          <Check className="h-3 w-3" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copiar prompt
                        </>
                      )}
                    </button>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[var(--foreground)]">
                    {coverPrompts[coverEngine]}
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {coverNegativePrompt && (
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                        Prompt negativo (o que evitar)
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[var(--foreground)]">
                        {coverNegativePrompt}
                      </p>
                    </div>
                  )}
                  {coverTip && (
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                        Dica de tipografia & composição
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[var(--foreground)]">{coverTip}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-4">
            <div className="flex flex-wrap items-center gap-5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--foreground)]">
                <input
                  type="checkbox"
                  checked={includeExercises}
                  onChange={(e) => setIncludeExercises(e.target.checked)}
                  className="accent-[var(--primary)]"
                />
                Exercícios práticos
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--foreground)]">
                <input
                  type="checkbox"
                  checked={includeSummary}
                  onChange={(e) => setIncludeSummary(e.target.checked)}
                  className="accent-[var(--primary)]"
                />
                Resumo executivo
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--foreground)]">
                <input
                  type="checkbox"
                  checked={includeGlossary}
                  onChange={(e) => setIncludeGlossary(e.target.checked)}
                  className="accent-[var(--primary)]"
                />
                Mini glossário
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl bg-[#0b3ba8] px-6 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Escrevendo ebook...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Recriar Ebook com PDF
                </>
              )}
            </button>
          </div>
          </div>

          {error && (
            <p className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </p>
          )}
        </div>
      </form>

      {ebook && (
        <div className="space-y-6 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-7">
          <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-5 lg:flex-row lg:items-center">
            <div className="min-w-0 flex-1 space-y-2">
              <p className="font-mono-tech text-xs text-[var(--primary)]">
                Pronto para abrir e baixar · {ebook.chapters.length} capítulos · {pdfFormat.toUpperCase()} · Capa {coverHex}
              </p>
              <input
                type="text"
                value={ebook.title}
                onChange={(e) => setEbook({ ...ebook, title: e.target.value })}
                onBlur={() => onSaved(ebook)}
                aria-label="Editar título do ebook"
                className="w-full rounded-lg border border-transparent bg-transparent font-display text-2xl font-extrabold text-[var(--foreground)] hover:border-[var(--border)] focus:border-[var(--primary)] focus:bg-[var(--background)] focus:px-2 focus:outline-none"
              />
              <input
                type="text"
                value={ebook.subtitle}
                onChange={(e) => setEbook({ ...ebook, subtitle: e.target.value })}
                onBlur={() => onSaved(ebook)}
                aria-label="Editar subtítulo do ebook"
                className="w-full rounded-lg border border-transparent bg-transparent text-sm text-[var(--muted-foreground)] hover:border-[var(--border)] focus:border-[var(--primary)] focus:bg-[var(--background)] focus:px-2 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={coverLoading}
                onClick={() => {
                  setShowCoverStudio(true);
                  void handleElaborateCover();
                  window.setTimeout(
                    () => coverSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }),
                    120
                  );
                }}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl bg-[#dfeefd] px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-[#0b3ba8] hover:bg-[#cfe5fb] disabled:opacity-60"
              >
                {coverLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
                {coverLoading ? "Criando capa..." : "Criar Capa do Ebook"}
              </button>
              <button
                type="button"
                disabled={exportingPdf}
                onClick={handleOpenPdf}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl border border-[#0b3ba8] bg-white px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-[#0b3ba8] hover:bg-[#f4f8fd] disabled:opacity-60"
              >
                {exportingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
                {exportingPdf ? "Gerando..." : "Abrir PDF"}
              </button>
              <button
                type="button"
                disabled={exportingPdf}
                onClick={handleDownloadPdf}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl bg-[#0b3ba8] px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-white hover:bg-[#092f87] disabled:opacity-60"
              >
                {exportingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                Baixar PDF
              </button>
              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl border border-[#dbe6f5] bg-white px-3.5 py-2.5 text-xs font-bold text-[#081120] hover:bg-[#f4f8fd]"
              >
                <FileCode className="h-4 w-4" />
                Roteiro .MD
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl bg-[var(--muted)]/60 p-4">
              <p className="text-xs font-semibold text-[var(--primary)]">Apresentação</p>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--foreground)]">
                {ebook.summary}
              </p>
            </div>

            <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)]">
              {ebook.chapters.map((ch) => (
                <details key={ch.number} open={ch.number === 1} className="group p-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-base font-bold text-[var(--foreground)]">
                    <span>
                      <span className="font-mono-tech mr-2 text-xs text-[var(--primary)]">
                        {String(ch.number).padStart(2, "0")}
                      </span>
                      {ch.title}
                    </span>
                    <span className="text-xs font-medium text-[var(--muted-foreground)] group-open:hidden">
                      Expandir
                    </span>
                    <span className="hidden text-xs font-medium text-[var(--primary)] group-open:inline">
                      Recolher
                    </span>
                  </summary>
                  <div className="mt-3 space-y-3 text-sm leading-relaxed text-[var(--muted-foreground)]">
                    <p className="font-medium text-[var(--foreground)]">Objetivo: {ch.objective}</p>
                    {ch.paragraphs.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                    {ch.callout && (
                      <div className="rounded-xl border border-[var(--border)] bg-[var(--accent)] p-3 text-xs text-[var(--foreground)]">
                        <strong>Ponto-chave:</strong> {ch.callout}
                      </div>
                    )}
                    {ch.checklist.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-[var(--foreground)]">Checklist prático</p>
                        <ul className="mt-1.5 space-y-1 text-xs">
                          {ch.checklist.map((c, idx) => (
                            <li key={idx}>□ {c}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </details>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
