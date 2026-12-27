import { useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Crown,
  FolderKanban,
  Globe,
  Image as ImageIcon,
  Radio,
  Sparkles,
  Users,
  Video,
  Wand2,
  Wrench,
} from "lucide-react";
import type { AppRoute } from "../types/studio";
import type { CommunitySection } from "./CommunityView";
import { SmartParticlesCanvas } from "./fx/SmartParticlesCanvas";
import { AnimatedBrandLogo } from "./fx/AnimatedBrandLogo";

interface UniverseNode {
  id: string;
  label: string;
  desc: string;
  icon: typeof Wand2;
  x: number; // percentage
  y: number; // percentage
  route: AppRoute;
  communitySection?: CommunitySection;
}

const UNIVERSE_NODES: UniverseNode[] = [
  { id: "studio", label: "Criação Digital", desc: "21 estúdios de IA", icon: Wand2, x: 20, y: 24, route: "studio" },
  { id: "estudo", label: "Estudo Digital", desc: "Editor pró foto e vídeo", icon: Video, x: 50, y: 15, route: "estudo" },
  { id: "sites", label: "Criação de Sites", desc: "Páginas e catálogos", icon: Globe, x: 80, y: 24, route: "sites" },
  { id: "ai_central", label: "Central de IA", desc: "Chat oficial e ferramentas", icon: Sparkles, x: 14, y: 52, route: "ai_central" },
  { id: "community", label: "Comunidade Digital", desc: "Feed, Stories e Colabs", icon: Users, x: 86, y: 52, route: "community", communitySection: "feed" },
  { id: "gallery", label: "Galeria Coletiva", desc: "Exposição comunitária", icon: ImageIcon, x: 74, y: 78, route: "community", communitySection: "gallery" },
  { id: "match", label: "Digital Match", desc: "Conexões criativas", icon: Users, x: 50, y: 86, route: "community", communitySection: "match" },
  { id: "live", label: "Digital Ao Vivo", desc: "Transmissões reais", icon: Radio, x: 26, y: 78, route: "community", communitySection: "live" },
  { id: "tools_central", label: "Central de Ferramentas", desc: "Utilitários avançados", icon: Wrench, x: 30, y: 40, route: "tools_central" },
  { id: "projects", label: "Meus Projetos", desc: "Rascunhos e histórico", icon: FolderKanban, x: 70, y: 40, route: "projects" },
  { id: "library", label: "Biblioteca", desc: "Arquivos salvos", icon: BookOpen, x: 34, y: 63, route: "library" },
  { id: "account", label: "Meu Plano", desc: "Conta e benefícios", icon: Crown, x: 66, y: 63, route: "account" },
  { id: "game", label: "O Último Registro", desc: "I.A DO DIGITAL GAME", icon: BookOpen, x: 50, y: 31, route: "game" },
];

interface DigitalUniverseViewProps {
  onNavigateRoute: (route: AppRoute, communitySection?: CommunitySection) => void;
  onBack: () => void;
}

export function DigitalUniverseView({ onNavigateRoute, onBack }: DigitalUniverseViewProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const activeNode = UNIVERSE_NODES.find((n) => n.id === hoveredId) || null;

  return (
    <section className="relative min-h-[calc(100dvh-4rem)] overflow-hidden bg-gradient-to-br from-[#060b16] via-[#09235d] to-[#0b3ba8] text-white">
      <div className="absolute inset-0">
        <SmartParticlesCanvas variant="dark" density={72} interactive />
      </div>

      {/* Header bar */}
      <div className="relative z-20 mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 pt-6 sm:px-6">
        <button
          type="button"
          onClick={onBack}
          className="ai-btn-interactive inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white backdrop-blur-md hover:bg-white/20"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar ao menu tradicional
        </button>
        <AnimatedBrandLogo size="sm" subtitle="Universo Digital" />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 pb-10 pt-4 sm:px-6">
        <div className="text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#bfdbfe]">
            Mapa Interativo do Ecossistema
          </p>
          <h1 className="mt-1 font-display text-[clamp(1.8rem,4vw,2.8rem)] font-extrabold tracking-tight text-white">
            Universo Digital
          </h1>
          <p className="mx-auto mt-1 max-w-xl text-xs text-[#dbeafe] sm:text-sm">
            Explore os núcleos conectados da I.A DO DIGITAL e clique para acessar qualquer módulo real da plataforma.
          </p>
        </div>

        {/* Desktop interactive orbital map */}
        <div className="relative mx-auto mt-6 hidden h-[580px] w-full max-w-5xl rounded-[2.25rem] border border-white/15 bg-white/5 backdrop-blur-xs md:block">
          {/* Connecting SVG lines */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            {UNIVERSE_NODES.map((node) => {
              const isHot = hoveredId === node.id;
              return (
                <line
                  key={`line-${node.id}`}
                  x1="50"
                  y1="50"
                  x2={node.x}
                  y2={node.y}
                  stroke={isHot ? "rgba(255,255,255,0.9)" : "rgba(147,197,253,0.34)"}
                  strokeWidth={isHot ? "0.45" : "0.22"}
                />
              );
            })}
          </svg>

          {/* Subtle orbital rings */}
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/15" />
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-[490px] w-[490px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#93c5fd]/15" />

          {/* Center Core */}
          <div className="absolute left-1/2 top-1/2 flex h-32 w-32 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 border-white/70 bg-gradient-to-br from-white/25 via-[#2563eb]/45 to-[#0b3ba8]/80 text-center shadow-[0_0_55px_rgba(96,165,250,0.6)] backdrop-blur-md">
            <Sparkles className="h-6 w-6 text-white" />
            <p className="mt-1 font-display text-[11px] font-extrabold tracking-tight text-white">
              I.A DO
            </p>
            <p className="font-display text-xs font-extrabold tracking-tight text-[#dbeafe]">
              DIGITAL
            </p>
          </div>

          {/* Interactive Nuclei */}
          {UNIVERSE_NODES.map((node) => {
            const Icon = node.icon;
            const isHot = hoveredId === node.id;
            return (
              <button
                key={node.id}
                type="button"
                onMouseEnter={() => setHoveredId(node.id)}
                onMouseLeave={() => setHoveredId(null)}
                onFocus={() => setHoveredId(node.id)}
                onBlur={() => setHoveredId(null)}
                onClick={() => onNavigateRoute(node.route, node.communitySection)}
                style={{ left: `${node.x}%`, top: `${node.y}%` }}
                className={`group absolute flex -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-left backdrop-blur-md transition-all duration-200 ${
                  isHot
                    ? "z-20 scale-110 border-white bg-white text-[#0b3ba8] shadow-[0_0_32px_rgba(255,255,255,0.65)]"
                    : "z-10 border-[#93c5fd]/40 bg-[#0b1f4d]/75 text-white hover:border-white"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                    isHot ? "bg-[#0b3ba8] text-white" : "bg-white/15 text-[#bfdbfe]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="leading-tight">
                  <p className="whitespace-nowrap font-display text-xs font-extrabold">
                    {node.label}
                  </p>
                  <p
                    className={`whitespace-nowrap text-[10px] ${
                      isHot ? "text-[#334155]" : "text-[#bfdbfe]"
                    }`}
                  >
                    {node.desc}
                  </p>
                </div>
              </button>
            );
          })}

          {activeNode && (
            <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-2xl border border-white/25 bg-[#060b16]/75 px-4 py-1.5 text-xs font-semibold text-[#dbeafe] backdrop-blur-md">
              Clique para abrir <strong className="text-white">{activeNode.label}</strong>
            </div>
          )}
        </div>

        {/* Mobile responsive grid fallback */}
        <div className="mt-6 grid grid-cols-2 gap-3 md:hidden">
          {UNIVERSE_NODES.map((node) => {
            const Icon = node.icon;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => onNavigateRoute(node.route, node.communitySection)}
                className="flex cursor-pointer flex-col items-start gap-2 rounded-2xl border border-white/20 bg-white/10 p-4 text-left backdrop-blur-md active:scale-95"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 text-white">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-display text-xs font-extrabold text-white">{node.label}</p>
                  <p className="text-[10px] text-[#dbeafe]">{node.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
