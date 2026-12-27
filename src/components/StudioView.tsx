import { useMemo, useState } from "react";
import {
  BookOpen,
  Briefcase,
  CalendarDays,
  CheckSquare,
  Code2,
  FileSearch,
  FileText,
  GraduationCap,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Mail,
  Megaphone,
  MessageSquarePlus,
  Mic,
  Moon,
  Music,
  Palette,
  PenTool,
  Presentation,
  Search,
  Sun,
  Terminal,
  Video,
} from "lucide-react";
import type {
  EbookData,
  HandoffMediaPayload,
  ImageArtData,
  MusicTrackData,
  StudioToolId,
  VideoProjectData,
} from "../types/studio";
import { EbookStudio } from "./EbookStudio";
import { VideoStudio } from "./VideoStudio";
import { ImageStudio } from "./ImageStudio";
import { MusicStudio } from "./MusicStudio";
import { DigitalToolPanel } from "./DigitalToolPanel";

interface StudioViewProps {
  activeTool: StudioToolId;
  theme: "light" | "dark";
  initialEbook?: EbookData | null;
  initialVideo?: VideoProjectData | null;
  initialArt?: ImageArtData | null;
  initialMusic?: MusicTrackData | null;
  initialToolData?: unknown;
  onSelectTool: (tool: StudioToolId) => void;
  onToggleTheme: () => void;
  onSaveEbook: (ebook: EbookData) => void;
  onSaveVideo: (video: VideoProjectData) => void;
  onSaveArt: (art: ImageArtData) => void;
  onSaveMusic: (track: MusicTrackData) => void;
  onSaveTool: (
    kind: Exclude<StudioToolId, "ebook" | "video" | "image" | "music"> | "business",
    title: string,
    subtitle: string,
    payload: unknown
  ) => void;
  onOpenPdf: (blob: Blob, filename: string, title: string) => void;
  onSendToPhotoStudio?: (payload: HandoffMediaPayload) => void;
  onSendToVideoEditor?: (payload: HandoffMediaPayload) => void;
  onSendToAudioStudio?: (payload: HandoffMediaPayload) => void;
}

type ToolCategory = "all" | "content" | "design" | "strategy";

const CATEGORIES: Array<{ id: ToolCategory; label: string }> = [
  { id: "all", label: "Todas (21)" },
  { id: "content", label: "Conteúdo & Áudio" },
  { id: "design", label: "Design & Web" },
  { id: "strategy", label: "Marketing & Estratégia" },
];

const STUDIO_TABS: Array<{
  id: StudioToolId;
  label: string;
  desc: string;
  category: Exclude<ToolCategory, "all">;
  icon: typeof BookOpen;
}> = [
  { id: "ebook", label: "Ebook PDF", desc: "Capa com IA + PDF paginado", category: "content", icon: BookOpen },
  { id: "video", label: "Vídeo 1h", desc: "Até 60 min com WebM e SRT", category: "content", icon: Video },
  { id: "music", label: "Música IA", desc: "12 vozes neurais, batida e WAV", category: "content", icon: Music },
  { id: "voice", label: "Narração & Vozes", desc: "24 vozes neurais de estúdio", category: "content", icon: Mic },
  { id: "article", label: "Artigos SEO", desc: "PDF, Markdown e HTML", category: "content", icon: FileText },
  { id: "course", label: "Curso & Ementa", desc: "Módulos, aulas e bônus", category: "content", icon: GraduationCap },
  { id: "quiz", label: "Quiz & Prova", desc: "Perguntas e gabarito PDF", category: "content", icon: HelpCircle },
  { id: "image", label: "Artes IA", desc: "PNG, SVG e prompts multi-IA", category: "design", icon: ImageIcon },
  { id: "landing", label: "Landing Page", desc: "HTML responsivo ao vivo", category: "design", icon: Code2 },
  { id: "deck", label: "Apresentação", desc: "Slides executivos em PDF", category: "design", icon: Presentation },
  { id: "brand", label: "Identidade", desc: "Brand Book e paleta HEX", category: "design", icon: Palette },
  { id: "carousel", label: "Carrossel", desc: "Slide a slide + legenda", category: "strategy", icon: Layers },
  { id: "social", label: "Posts & Legendas", desc: "Legendas, ganchos e hashtags", category: "strategy", icon: MessageSquarePlus },
  { id: "ads", label: "Anúncios A/B", desc: "Meta, Google e TikTok Ads", category: "strategy", icon: Megaphone },
  { id: "newsletter", label: "Email & News", desc: "Assuntos A/B e envio pronto", category: "strategy", icon: Mail },
  { id: "copy", label: "Copy & Funil", desc: "VSL, anúncios e emails", category: "strategy", icon: PenTool },
  { id: "proposal", label: "Proposta PDF", desc: "Orçamento e escopo comercial", category: "strategy", icon: Briefcase },
  { id: "checklist", label: "Checklist & SOP", desc: "Processos passo a passo", category: "strategy", icon: CheckSquare },
  { id: "prompt", label: "Prompts Multi-IA", desc: "ChatGPT, Gemini, Claude e mais", category: "strategy", icon: Terminal },
  { id: "calendar", label: "Calendário", desc: "7 a 30 dias em CSV e PDF", category: "strategy", icon: CalendarDays },
  { id: "research", label: "Pesquisador", desc: "Análise comparativa em PDF", category: "strategy", icon: FileSearch },
];

export function StudioView({
  activeTool,
  theme,
  initialEbook,
  initialVideo,
  initialArt,
  initialMusic,
  initialToolData,
  onSelectTool,
  onToggleTheme,
  onSaveEbook,
  onSaveVideo,
  onSaveArt,
  onSaveMusic,
  onSaveTool,
  onOpenPdf,
  onSendToPhotoStudio,
  onSendToVideoEditor,
  onSendToAudioStudio,
}: StudioViewProps) {
  const [category, setCategory] = useState<ToolCategory>("all");
  const [search, setSearch] = useState("");

  const visibleTabs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return STUDIO_TABS.filter((t) => {
      const catOk = category === "all" || t.category === category;
      const textOk = !q || t.label.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [category, search]);

  return (
    <div className="ai-grid min-h-[75vh]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono-tech text-xs font-medium uppercase tracking-wider text-[var(--ai-cyan)]">
              Estúdio Neural · 21 ferramentas · Planos Gratuito ao Digital Pro
            </p>
            <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
              Criação <span className="brand-gradient-text">Digital</span>
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[var(--muted-foreground)]">
              Ebooks em PDF com capa elaborada por IA, vídeos de até 1 hora, música com voz neural em WAV,
              artes, landing pages, apresentações, calendários, cursos, artigos SEO, prompts e muito mais.
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex w-fit cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--card)] px-4 py-2 text-xs font-medium text-[var(--foreground)] hover:border-[var(--ai-cyan)]"
          >
            {theme === "dark" ? (
              <>
                <Sun className="h-3.5 w-3.5" />
                Modo claro
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" />
                Modo escuro
              </>
            )}
          </button>
        </div>

        {/* Category filter + live search */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar ferramentas por categoria">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  category === cat.id
                    ? "ai-btn-glow text-white"
                    : "border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:border-[var(--ai-cyan)] hover:text-[var(--foreground)]"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar ferramenta..."
              className="w-full rounded-full border border-[var(--border)] bg-[var(--card)] py-2 pl-9 pr-4 text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--ai-cyan)] focus:outline-none"
            />
          </div>
        </div>

        {/* Airy horizontal tool tabs */}
        <div
          className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5"
          role="tablist"
          aria-label="Ferramentas da área de Criação Digital"
        >
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTool === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTool(tab.id)}
                className={`flex cursor-pointer flex-col items-start gap-1 rounded-2xl p-3.5 text-left transition-all ${
                  isActive
                    ? "ai-btn-glow text-white"
                    : "ai-card-glow border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)]"
                }`}
              >
                <div className="flex w-full items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate font-display text-xs font-bold">{tab.label}</span>
                </div>
                <span
                  className={`line-clamp-1 text-[11px] ${
                    isActive ? "opacity-90" : "text-[var(--muted-foreground)]"
                  }`}
                >
                  {tab.desc}
                </span>
              </button>
            );
          })}
        {visibleTabs.length === 0 && (
          <p className="col-span-full py-4 text-xs text-[var(--muted-foreground)]">
            Nenhuma ferramenta encontrada para “{search}”.
          </p>
        )}
      </div>

      <div className="mt-8">
        {activeTool === "ebook" && (
          <EbookStudio
            initialData={initialEbook}
            onSaved={onSaveEbook}
            onOpenPdf={onOpenPdf}
            onSendToPhotoStudio={onSendToPhotoStudio}
          />
        )}
        {activeTool === "video" && (
          <VideoStudio
            initialData={initialVideo}
            onSaved={onSaveVideo}
            onOpenPdf={onOpenPdf}
            onSendToVideoEditor={onSendToVideoEditor}
          />
        )}
        {activeTool === "image" && (
          <ImageStudio key={initialArt?.id || "new-art"} initialData={initialArt} onSaved={onSaveArt} />
        )}
        {activeTool === "music" && (
          <MusicStudio
            initialData={initialMusic}
            onSaved={onSaveMusic}
            onOpenPdf={onOpenPdf}
            onSendToVideoEditor={onSendToVideoEditor}
            onSendToAudioStudio={onSendToAudioStudio}
          />
        )}
        {activeTool !== "ebook" &&
          activeTool !== "video" &&
          activeTool !== "image" &&
          activeTool !== "music" && (
            <DigitalToolPanel
              tool={activeTool}
              initialData={initialToolData}
              onSaved={onSaveTool}
              onOpenPdf={onOpenPdf}
            />
          )}
      </div>
      </div>
    </div>
  );
}
