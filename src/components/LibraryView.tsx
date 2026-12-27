import { useState } from "react";
import { ArrowUpRight, Download, Eye, Film, FolderOpen, LayoutGrid, List, Loader2, Scissors, Search, ShieldCheck, Trash2, Wand2 } from "lucide-react";
import type {
  BrandData,
  CalendarData,
  CarouselData,
  DeckData,
  EbookData,
  HandoffMediaPayload,
  ImageArtData,
  LandingData,
  LibraryItem,
  MusicTrackData,
  StructuredToolData,
  VideoProjectData,
  WebsiteProjectData,
} from "../types/studio";
import {
  downloadBlob,
  generateBrandPdfBlob,
  generateDeckPdfBlob,
  generateDocPdfBlob,
  generateEbookPdfBlob,
  generateVideoScriptPdfBlob,
  getSafeFilename,
  rasterizeSvgToDataUrl,
} from "../lib/pdf";
import { exportSvgAsPng, generateSrtFromVideo } from "../lib/media";

interface LibraryViewProps {
  items: LibraryItem[];
  onDelete: (id: string) => void;
  onOpenItem: (item: LibraryItem) => void;
  onMoveFolder?: (id: string, folder: string) => void;
  onGoStudio: () => void;
  onOpenPdf: (blob: Blob, filename: string, title: string) => void;
  onHandoffMedia?: (payload: HandoffMediaPayload) => void;
}

const FOLDERS = ["Todas", "Geral", "Empresas", "Redes Sociais", "Ebooks & Textos", "Vídeos", "Favoritos"];

const KIND_LABELS: Record<string, string> = {
  all: "Todos",
  ebook: "Ebooks",
  video: "Vídeos",
  music: "Músicas IA",
  image: "Artes",
  photo_edit: "Fotos Editadas",
  video_edit: "Vídeos Timeline",
  thumbnail: "Miniaturas",
  subtitle: "Legendas",
  audio: "Áudios",
  landing: "Landing Pages",
  carousel: "Carrosséis",
  deck: "Apresentações",
  brand: "Identidades",
  copy: "Copy",
  prompt: "Prompts",
  voice: "Narração",
  calendar: "Calendários",
  course: "Cursos",
  article: "Artigos SEO",
  research: "Pesquisas",
  ads: "Anúncios A/B",
  social: "Posts & Legendas",
  newsletter: "Emails & News",
  proposal: "Propostas",
  quiz: "Quiz & Provas",
  checklist: "Checklists & SOP",
  business: "Empresarial",
  website: "Sites",
  ai_central: "Central de IA",
};

const PDF_SUPPORTED_KINDS = new Set([
  "ebook",
  "video",
  "deck",
  "brand",
  "music",
  "carousel",
  "calendar",
  "copy",
  "prompt",
  "voice",
  "course",
  "article",
  "research",
  "ads",
  "social",
  "newsletter",
  "proposal",
  "quiz",
  "checklist",
  "business",
  "ai_central",
]);

async function buildPdfForItem(item: LibraryItem): Promise<Blob | null> {
  if (!item?.payload || typeof item.payload !== "object") return null;
  if (item.kind === "ebook") {
    const ebook = item.payload as EbookData;
    let finalCover = ebook.coverImageDataUrl;
    if (!finalCover && ebook.coverSvgCode) {
      const dims: [number, number] =
        ebook.pdfFormat === "square" ? [1200, 1200] : ebook.pdfFormat === "book" ? [1000, 1500] : [1120, 1584];
      const raster = await rasterizeSvgToDataUrl(ebook.coverSvgCode, dims[0], dims[1]);
      if (raster) finalCover = raster;
    }
    return generateEbookPdfBlob({ ...ebook, coverImageDataUrl: finalCover });
  }
  if (item.kind === "video") return generateVideoScriptPdfBlob(item.payload as VideoProjectData);
  if (item.kind === "deck") return generateDeckPdfBlob(item.payload as DeckData);
  if (item.kind === "brand") return generateBrandPdfBlob(item.payload as BrandData);
  if (item.kind === "music") {
    const track = item.payload as MusicTrackData;
    const chords = Array.isArray(track.chordProgression) ? track.chordProgression : [];
    return generateDocPdfBlob(
      {
        tool: "music",
        title: track.title || item.title,
        summary: `${track.genre || "Música"} · ${track.mood || ""} · ${track.bpm || 110} BPM · Tom: ${track.musicalKey || "—"}${track.musicVoiceName ? ` · Vocal: ${track.musicVoiceName}` : ""}`,
        sections: [
          {
            heading: "Acordes e Produção",
            content: `Progressão: ${chords.join(" — ") || "Livre"}\n${track.productionNotes || ""}`,
          },
          { heading: "Letra Completa", content: track.lyrics || "[Faixa Instrumental]" },
          { heading: "Prompt para Lyria / Suno / Udio", content: track.externalPrompt || "" },
        ],
        readyToCopy: track.lyrics || "",
        nextSteps: ["Abra o Estúdio de Música para reproduzir a música completa (batida + voz) ou baixar em .WAV."],
        createdAt: track.createdAt || item.createdAt,
      },
      "MÚSICA IA",
    );
  }
  if (item.kind === "carousel") {
    const car = item.payload as CarouselData;
    const slides = Array.isArray(car.slides) ? car.slides : [];
    return generateDocPdfBlob(
      {
        tool: "carousel",
        title: car.title || item.title,
        summary: `${car.platform || "Social"} · ${slides.length} slides`,
        sections: [
          ...slides.map((s, idx) => ({
            heading: `Slide ${String(s.number ?? idx + 1).padStart(2, "0")} — ${s.role || ""}: ${s.headline || ""}`,
            content: `${s.body || ""}\nDireção visual: ${s.visualTip || ""}`,
          })),
          {
            heading: "Legenda e Hashtags",
            content: `${car.caption || ""}\n\n${(Array.isArray(car.hashtags) ? car.hashtags : []).join(" ")}`,
          },
        ],
        readyToCopy: `${car.caption || ""}\n\n${(Array.isArray(car.hashtags) ? car.hashtags : []).join(" ")}`,
        nextSteps: ["Monte cada slide usando a direção visual indicada."],
        createdAt: car.createdAt || item.createdAt,
      },
      "CARROSSEL",
    );
  }
  if (item.kind === "calendar") {
    const cal = item.payload as CalendarData;
    const entries = Array.isArray(cal.entries) ? cal.entries : [];
    return generateDocPdfBlob(
      {
        tool: "calendar",
        title: cal.title || item.title,
        summary: `${cal.platform || "Redes"} · ${entries.length} dias — ${cal.summary || ""}`,
        sections: entries.map((entry, idx) => ({
          heading: `Dia ${String(entry.day ?? idx + 1).padStart(2, "0")} — ${entry.format || ""} (${entry.pillar || ""})`,
          content: `${entry.headline || ""}\nGancho: ${entry.hook || ""}\nCTA: ${entry.cta || ""}`,
        })),
        readyToCopy: entries
          .map((e, idx) => `Dia ${e.day ?? idx + 1} [${e.format || ""}]: ${e.headline || ""} | CTA: ${e.cta || ""}`)
          .join("\n"),
        nextSteps: ["Abra o Calendário Editorial para exportar em CSV."],
        createdAt: cal.createdAt || item.createdAt,
      },
      "CALENDÁRIO EDITORIAL",
    );
  }
  if (item.kind === "ai_central") {
    const aiData = item.payload as { title?: string; content?: string; variations?: string[]; tips?: string[]; createdAt?: string };
    return generateDocPdfBlob(
      {
        tool: "ai_central",
        title: aiData.title || item.title,
        summary: item.subtitle,
        sections: [
          { heading: "Conteúdo Gerado", content: aiData.content || "" },
          ...(Array.isArray(aiData.variations) && aiData.variations.length
            ? [{ heading: "Variações & Alternativas", content: aiData.variations.join("\n\n") }]
            : []),
        ],
        readyToCopy: aiData.content || "",
        nextSteps: Array.isArray(aiData.tips) ? aiData.tips : [],
        createdAt: aiData.createdAt || item.createdAt,
      },
      "CENTRAL DE IA",
    );
  }
  if (PDF_SUPPORTED_KINDS.has(item.kind)) {
    const data = item.payload as StructuredToolData;
    return generateDocPdfBlob(
      {
        ...data,
        title: data.title || item.title,
        summary: data.summary || item.subtitle,
        sections: Array.isArray(data.sections) ? data.sections : [],
        readyToCopy: data.readyToCopy || "",
        nextSteps: Array.isArray(data.nextSteps) ? data.nextSteps : [],
        createdAt: data.createdAt || item.createdAt,
      },
      item.kind.toUpperCase(),
    );
  }
  return null;
}

export function LibraryView({
  items,
  onDelete,
  onOpenItem,
  onMoveFolder,
  onGoStudio,
  onOpenPdf,
  onHandoffMedia,
}: LibraryViewProps) {
  const [filter, setFilter] = useState("all");
  const [folderFilter, setFolderFilter] = useState("Todas");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const q = searchQuery.trim().toLowerCase();
  const filtered = items.filter((item) => {
    const matchKind = filter === "all" || item.kind === filter;
    const matchFolder = folderFilter === "Todas" || (item.folder || "Geral") === folderFilter;
    const matchSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      (KIND_LABELS[item.kind] || item.kind).toLowerCase().includes(q);
    return matchKind && matchFolder && matchSearch;
  });
  const availableKinds = ["all", ...Array.from(new Set(items.map((i) => i.kind)))];

  const handleOpenItemPdf = async (item: LibraryItem) => {
    setError("");
    setBusyId(item.id);
    try {
      const pdfBlob = await buildPdfForItem(item);
      if (!pdfBlob) {
        setError("Não foi possível gerar o PDF deste item. Abra o projeto para exportar.");
        return;
      }
      onOpenPdf(pdfBlob, getSafeFilename(item.title, "pdf"), item.title);
    } catch {
      setError("Este arquivo salvo está incompleto para gerar PDF. Tente abri-lo ou criar um novo.");
    } finally {
      setBusyId("");
    }
  };

  const handleDownloadItemPdf = async (item: LibraryItem) => {
    setError("");
    setBusyId(item.id);
    try {
      const pdfBlob = await buildPdfForItem(item);
      if (!pdfBlob) {
        setError("Não foi possível gerar o PDF deste item.");
        return;
      }
      downloadBlob(pdfBlob, getSafeFilename(item.title, "pdf"));
    } catch {
      setError("Não foi possível exportar este item em PDF.");
    } finally {
      setBusyId("");
    }
  };

  const handleQuickExport = async (item: LibraryItem, format: "png" | "svg" | "html" | "srt" | "csv" | "txt") => {
    setError("");
    try {
      if (format === "png" && item.kind === "image") {
        const art = item.payload as ImageArtData;
        await exportSvgAsPng(art.svgCode, art.viewBox, getSafeFilename(item.title, "png"));
        return;
      }
      if (format === "svg" && item.kind === "image") {
        const art = item.payload as ImageArtData;
        downloadBlob(new Blob([art.svgCode], { type: "image/svg+xml;charset=utf-8" }), getSafeFilename(item.title, "svg"));
        return;
      }
      if (format === "html" && (item.kind === "landing" || item.kind === "website")) {
        const htmlSource = (item.payload as LandingData | WebsiteProjectData).htmlCode;
        downloadBlob(new Blob([htmlSource], { type: "text/html;charset=utf-8" }), getSafeFilename(item.title, "html"));
        return;
      }
      if (format === "srt" && item.kind === "video") {
        const srt = generateSrtFromVideo(item.payload as VideoProjectData);
        downloadBlob(new Blob([srt], { type: "text/plain;charset=utf-8" }), getSafeFilename(item.title, "srt"));
        return;
      }
      if (format === "csv" && item.kind === "calendar") {
        const cal = item.payload as CalendarData;
        const esc = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
        const lines = ["Dia,Formato,Pilar,Tema,Gancho,CTA"];
        for (const e of Array.isArray(cal.entries) ? cal.entries : []) {
          lines.push([esc(e.day), esc(e.format), esc(e.pillar), esc(e.headline), esc(e.hook), esc(e.cta)].join(","));
        }
        downloadBlob(new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" }), getSafeFilename(item.title, "csv"));
        return;
      }
      if (format === "txt" && item.kind === "music") {
        const track = item.payload as MusicTrackData;
        downloadBlob(
          new Blob([`${track.title}\n${track.genre} · ${track.bpm} BPM\n\n${track.lyrics}\n\n${track.externalPrompt}`], {
            type: "text/plain;charset=utf-8",
          }),
          getSafeFilename(item.title, "txt"),
        );
      }
      if (format === "txt" && item.kind === "ai_central") {
        const aiData = item.payload as { title?: string; content?: string };
        downloadBlob(
          new Blob([`${aiData.title || item.title}\n\n${aiData.content || ""}`], { type: "text/plain;charset=utf-8" }),
          getSafeFilename(item.title, "txt"),
        );
      }
    } catch {
      setError("Não foi possível exportar este arquivo agora.");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono-tech text-xs font-medium uppercase tracking-wider text-[var(--ai-cyan)]">
            Armazenamento local seguro
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
            Sua Biblioteca de Criações
          </h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Todos os ebooks, vídeos, músicas, artes e documentos gerados ficam salvos neste
            navegador para reabrir ou baixar em PDF quando quiser.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoStudio}
          className="ai-btn-glow w-fit cursor-pointer whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-semibold text-white"
        >
          Criar novo projeto
        </button>
      </div>

        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-[#dbe6f5] bg-[#f4f8fd] px-4 py-2.5 text-xs text-[#0b3ba8]">
        <ShieldCheck className="h-4 w-4 shrink-0" />
        <span>
          <strong>Arquivos protegidos:</strong> suas criações salvas permanecem na sua Biblioteca mesmo se um plano expirar.
        </span>
      </div>

      {error && (
        <p className="mt-5 rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}

      {items.length > 0 && (
        <div className="mt-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[230px] flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar na sua Biblioteca..."
                className="w-full rounded-2xl border border-[var(--border)] bg-[var(--card)] py-2 pl-10 pr-4 text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-xs">
                <FolderOpen className="h-3.5 w-3.5 text-[#0b3ba8]" />
                <select
                  value={folderFilter}
                  onChange={(e) => setFolderFilter(e.target.value)}
                  className="bg-transparent font-semibold focus:outline-none"
                >
                  {FOLDERS.map((f) => (
                    <option key={f} value={f}>{f === "Todas" ? "Pasta: Todas" : f}</option>
                  ))}
                </select>
              </div>

              <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--card)] p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-label="Grade"
                  className={`cursor-pointer rounded-lg p-1.5 ${viewMode === "grid" ? "bg-[#0b3ba8] text-white" : "text-[var(--muted-foreground)]"}`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="Lista"
                  className={`cursor-pointer rounded-lg p-1.5 ${viewMode === "list" ? "bg-[#0b3ba8] text-white" : "text-[var(--muted-foreground)]"}`}
                >
                  <List className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {availableKinds.map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => setFilter(kind)}
                className={`cursor-pointer whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  filter === kind
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                    : "border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                }`}
              >
                {KIND_LABELS[kind] ?? kind}
              </button>
            ))}
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="ai-glass mt-10 rounded-3xl border border-dashed border-[var(--border)] p-12 text-center">
          <h2 className="font-display text-xl font-bold text-[var(--foreground)]">
            Nenhuma criação salva ainda
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--muted-foreground)]">
            Crie seu primeiro ebook em PDF real, projeto de vídeo, site, música ou arte digital para gerenciar e baixar aqui.
          </p>
          <button
            type="button"
            onClick={onGoStudio}
            className="ai-btn-glow mt-6 cursor-pointer rounded-full px-6 py-2.5 text-sm font-semibold text-white"
          >
            Ir para Criação Digital
          </button>
        </div>
      ) : (
        <div className={viewMode === "grid" ? "mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3" : "mt-6 space-y-3"}>
          {filtered.map((item) => {
            const canPdf = PDF_SUPPORTED_KINDS.has(item.kind);
            return (
              <div
                key={item.id}
                className={`ai-card-glow flex justify-between rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 ${
                  viewMode === "list" ? "flex-col gap-3 sm:flex-row sm:items-center" : "flex-col"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted-foreground)]">
                    <span className="font-mono-tech font-medium text-[var(--ai-cyan)]">
                      {KIND_LABELS[item.kind] ?? item.kind}
                    </span>
                    <div className="flex items-center gap-2">
                      {onMoveFolder && (
                        <select
                          value={item.folder || "Geral"}
                          onChange={(e) => onMoveFolder(item.id, e.target.value)}
                          className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 py-0.5 text-[10px] font-semibold"
                        >
                          {FOLDERS.filter((f) => f !== "Todas").map((f) => (
                            <option key={f} value={f}>{f}</option>
                          ))}
                        </select>
                      )}
                      <span className="font-mono-tech">
                        {new Date(item.createdAt).toLocaleDateString("pt-BR")}
                      </span>
                    </div>
                  </div>
                  <h3 className="mt-2 truncate font-display text-lg font-bold leading-snug text-[var(--foreground)]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--muted-foreground)]">{item.subtitle}</p>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                  <button
                    type="button"
                    onClick={() => onOpenItem(item)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--muted)] px-3 py-1.5 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--accent)]"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
                    Abrir
                  </button>
                  {canPdf && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleOpenItemPdf(item)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--primary)] bg-[var(--accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--primary)] disabled:opacity-60"
                      >
                        {busyId === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
                        Ver PDF
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleDownloadItemPdf(item)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)] disabled:opacity-60"
                      >
                        <Download className="h-3.5 w-3.5" />
                        PDF
                      </button>
                    </>
                  )}
                  {item.kind === "image" && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleQuickExport(item, "png")}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--primary)] bg-[var(--accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--primary)]"
                      >
                        <Download className="h-3 w-3" />
                        PNG
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleQuickExport(item, "svg")}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)]"
                      >
                        SVG
                      </button>
                    </>
                  )}
                  {(item.kind === "landing" || item.kind === "website") && (
                    <button
                      type="button"
                      onClick={() => void handleQuickExport(item, "html")}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--primary)] bg-[var(--accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--primary)]"
                    >
                      <Download className="h-3 w-3" />
                      .HTML
                    </button>
                  )}
                  {item.kind === "video" && (
                    <button
                      type="button"
                      onClick={() => void handleQuickExport(item, "srt")}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)]"
                    >
                      .SRT
                    </button>
                  )}
                  {item.kind === "calendar" && (
                    <button
                      type="button"
                      onClick={() => void handleQuickExport(item, "csv")}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)]"
                    >
                      .CSV
                    </button>
                  )}
                  {(item.kind === "music" || item.kind === "ai_central") && (
                    <button
                      type="button"
                      onClick={() => void handleQuickExport(item, "txt")}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)]"
                    >
                      .TXT
                    </button>
                  )}
                  {onHandoffMedia && (item.kind === "image" || item.kind === "photo_edit" || item.kind === "thumbnail" || (item.kind === "ebook" && Boolean((item.payload as EbookData | null)?.coverImageDataUrl || (item.payload as EbookData | null)?.coverSvgCode))) && (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          const p = item.payload as Record<string, unknown>;
                          const raw =
                            (typeof p.dataUrl === "string" && p.dataUrl) ||
                            (typeof p.coverImageDataUrl === "string" && p.coverImageDataUrl) ||
                            (typeof p.svgCode === "string" && (await rasterizeSvgToDataUrl(p.svgCode, 1080, 1080))) ||
                            (typeof p.coverSvgCode === "string" && (await rasterizeSvgToDataUrl(p.coverSvgCode, 1120, 1584))) ||
                            "";
                          if (!raw) return;
                          onHandoffMedia({
                            id: `handoff-${item.id}`,
                            title: item.title,
                            mediaType: "image",
                            dataUrl: raw,
                            target: "photo_studio",
                          });
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#dfeefd] px-2.5 py-1.5 text-xs font-semibold text-[#0b3ba8]"
                      >
                        <Wand2 className="h-3 w-3" />
                        Editar Foto
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const p = item.payload as Record<string, unknown>;
                          const raw =
                            (typeof p.dataUrl === "string" && p.dataUrl) ||
                            (typeof p.coverImageDataUrl === "string" && p.coverImageDataUrl) ||
                            (typeof p.svgCode === "string" && (await rasterizeSvgToDataUrl(p.svgCode, 1080, 1080))) ||
                            (typeof p.coverSvgCode === "string" && (await rasterizeSvgToDataUrl(p.coverSvgCode, 1120, 1584))) ||
                            "";
                          if (!raw) return;
                          onHandoffMedia({
                            id: `bg-${item.id}`,
                            title: item.title,
                            mediaType: "image",
                            dataUrl: raw,
                            target: "bg_remover",
                          });
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)]"
                      >
                        <Scissors className="h-3 w-3" />
                        Remover Fundo
                      </button>
                    </>
                  )}
                  {onHandoffMedia && (item.kind === "video" || item.kind === "video_edit" || item.kind === "image" || item.kind === "photo_edit" || (item.kind === "music" && Boolean((item.payload as MusicTrackData | null)?.vocalAudioBase64))) && (
                    <button
                      type="button"
                      onClick={async () => {
                        const p = item.payload as Record<string, unknown>;
                        if (item.kind === "music" && typeof p.vocalAudioBase64 === "string") {
                          onHandoffMedia({
                            id: `vid-aud-${item.id}`,
                            title: item.title,
                            mediaType: "audio",
                            dataUrl: `data:${(p.vocalAudioMime as string) || "audio/wav"};base64,${p.vocalAudioBase64}`,
                            target: "video_editor",
                          });
                          return;
                        }
                        const raw =
                          (typeof p.dataUrl === "string" && p.dataUrl) ||
                          (typeof p.svgCode === "string" && (await rasterizeSvgToDataUrl(p.svgCode, 1280, 720))) ||
                          "";
                        if (raw) {
                          onHandoffMedia({
                            id: `vid-img-${item.id}`,
                            title: item.title,
                            mediaType: "image",
                            dataUrl: raw,
                            target: "video_editor",
                          });
                        } else if (item.kind === "video") {
                          const vp = item.payload as VideoProjectData;
                          onHandoffMedia({
                            id: `vid-subs-${item.id}`,
                            title: vp.title || item.title,
                            mediaType: "subtitles",
                            subtitles: (vp.scenes || []).map((s, idx) => ({
                              id: `vs-${idx}`,
                              startSec: s.startTimeSec,
                              endSec: s.endTimeSec,
                              text: s.onScreenText || s.narration,
                            })),
                            target: "video_editor",
                          });
                        }
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#dfeefd] px-2.5 py-1.5 text-xs font-semibold text-[#0b3ba8]"
                    >
                      <Film className="h-3 w-3" />
                      Abrir no Editor de Vídeo
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label="Excluir criação"
                    className="ml-auto inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--muted-foreground)] hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
