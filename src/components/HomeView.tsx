import {
  ArrowUpRight,
  Bell,
  Calculator,
  ClipboardList,
  Compass,
  FolderKanban,
  GitCompareArrows,
  Globe,
  Megaphone,
  MessageCircle,
  PackageSearch,
  Sparkles,
  Users,
  Video,
  Wand2,
  Wrench,
} from "lucide-react";
import {
  STUDIO_IMAGE_PATHS,
  type AppRoute,
  type LibraryItem,
  type StudioToolId,
  type UnifiedProjectRecord,
  type UserAccountState,
} from "../types/studio";
import { SmartParticlesCanvas } from "./fx/SmartParticlesCanvas";

interface HomeViewProps {
  account: UserAccountState;
  library: LibraryItem[];
  recentProjects: UnifiedProjectRecord[];
  onNavigate: (route: AppRoute) => void;
  onOpenBrandTab: (tab: "artes" | "prompt") => void;
  onOpenTool: (tool: StudioToolId) => void;
  onOpenChatWithPrompt: (prompt: string) => void;
  onOpenLibraryItem: (item: LibraryItem) => void;
}

const BUSINESS_TOOLS = [
  {
    title: "Orçamento inteligente",
    description: "Identifica o serviço, coleta as informações e apresenta uma estimativa.",
    icon: Calculator,
    prompt: "Quero fazer um orçamento inteligente. Pode identificar o serviço e me fazer as perguntas para apresentar uma estimativa?",
  },
  {
    title: "Criador de briefing",
    description: "Organiza as informações do seu projeto para a equipe.",
    icon: ClipboardList,
    prompt: "Quero criar um briefing completo para organizar as informações do meu projeto para a equipe da PH Digital Artes.",
  },
  {
    title: "Consultor de serviços",
    description: "Recomenda as soluções certas para a sua necessidade.",
    icon: Compass,
    prompt: "Preciso de ajuda do consultor de serviços para saber quais artes ou combos são ideais para a minha necessidade.",
  },
  {
    title: "Comparador",
    description: "Explica as diferenças entre serviços e preços.",
    icon: GitCompareArrows,
    prompt: "Quero usar o comparador para entender as diferenças entre serviços, combos e preços da PH Digital Artes e PH Prompt.",
  },
  {
    title: "Consultor de divulgação",
    description: "Sugere materiais para campanhas e redes sociais.",
    icon: Megaphone,
    prompt: "Quero falar com o consultor de divulgação para montar os melhores materiais para minha campanha e redes sociais.",
  },
  {
    title: "Central PH PROMPT",
    description: "Apresenta as coleções e recomenda pacotes de prompts.",
    icon: PackageSearch,
    prompt: "Quero conhecer as 30 coleções e combos da PH PROMPT e receber uma recomendação.",
  },
];

const QUICK_AREAS: Array<{
  route: AppRoute;
  title: string;
  desc: string;
  icon: typeof Wand2;
}> = [
  { route: "estudo", title: "Estudo Digital", desc: "Editor pró de fotos e vídeos", icon: Video },
  { route: "sites", title: "Criação de Sites", desc: "Landing pages e catálogos IA", icon: Globe },
  { route: "ai_central", title: "Central de IA", desc: "Chat oficial + 17 ferramentas rápidas", icon: Sparkles },
  { route: "tools_central", title: "Central de Ferramentas", desc: "Conversor, QR, OCR, recorte e mais", icon: Wrench },
  { route: "projects", title: "Meus Projetos", desc: "Organize e retome rascunhos", icon: FolderKanban },
  { route: "community", title: "Comunidade Digital", desc: "Feed, Stories, Reels, Grupos Digitais, Play e Lives", icon: Users },
];

export function HomeView({
  account,
  library,
  recentProjects,
  onNavigate,
  onOpenBrandTab,
  onOpenTool,
  onOpenChatWithPrompt,
  onOpenLibraryItem,
}: HomeViewProps) {
  const firstName = account.user?.name?.split(" ")[0];

  return (
    <div className="flex flex-col bg-[var(--background)]">
      {/* HERO — Mascote oficial A I.A DO DIGITAL + Partículas, Ondas e Órbitas Azul-Caneta */}
      <section className="ai-bg-drift relative overflow-hidden border-b border-[#bfdbfe]/60 dark:border-blue-900/40">
        <div className="pointer-events-none absolute inset-0">
          <SmartParticlesCanvas variant="light" density={60} interactive />
        </div>
        {/* Subtle luminous white & blue ambient glow orbs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[#60a5fa]/22 blur-3xl ai-logo-pulse"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-10 h-80 w-80 rounded-full bg-[#0b3ba8]/18 blur-3xl ai-logo-pulse"
          style={{ animationDelay: "1200ms" }}
        />

        <div className="relative z-10 mx-auto max-w-5xl px-5 pb-10 pt-8 lg:pb-16 lg:pt-14">
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="ai-stagger-1 space-y-5 lg:col-span-7">
              <div className="ai-holo-card inline-flex items-center gap-2 rounded-full px-3.5 py-1.5">
                <span className="ai-dot-pulse h-2 w-2 rounded-full bg-[#0b3ba8] shadow-[0_0_8px_#3b82f6] dark:bg-[#60a5fa]" />
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#0b3ba8] dark:text-[#bfdbfe]">
                  {firstName ? `Olá, ${firstName} · Bem-vindo de volta` : "Criatividade encontra inteligência"}
                </span>
              </div>

              <h1 className="font-display text-[clamp(2.45rem,6vw,4.35rem)] font-extrabold leading-[1.03] tracking-[-0.03em] text-[var(--foreground)]">
                Duas marcas.
                <br />
                Uma inteligência.
                <br />
                <span className="brand-gradient-text">Infinitas possibilidades.</span>
              </h1>

              <p className="max-w-lg text-[16px] leading-relaxed text-[var(--muted-foreground)]">
                Olá{firstName ? `, ${firstName}` : ""}! Sou a <strong className="font-bold text-[var(--foreground)]">A I.A DO DIGITAL</strong>, a central da PH DIGITAL ARTES e da PH PROMPT. Tiro dúvidas, organizo seu projeto, acompanho seu pedido e ainda crio com você.
              </p>

              <div className="flex flex-col items-start gap-3 pt-1 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => onNavigate("ai_central")}
                  className="ai-btn-glow ai-btn-interactive ai-icon-hover inline-flex cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-2xl px-6 py-3.5 text-[15px] font-semibold text-white"
                >
                  <MessageCircle className="h-4 w-4" />
                  Conversar com a IA
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("universe")}
                  className="ai-btn-interactive ai-icon-hover inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl border border-[#93c5fd] bg-white/95 px-5 py-3.5 text-[14px] font-bold text-[#0b3ba8] shadow-xs backdrop-blur-xs hover:bg-[#eff6ff] dark:border-blue-800 dark:bg-slate-900/85 dark:text-[#93c5fd]"
                >
                  <Compass className="h-4 w-4" />
                  Universo Digital
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("game")}
                  className="ai-btn-interactive ai-icon-hover inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl border border-[#0b3ba8]/25 bg-[#08142a] px-5 py-3.5 text-[14px] font-bold text-white shadow-xs hover:bg-[#0b3ba8]"
                >
                  O Último Registro
                </button>
              </div>
            </div>

            <div className="ai-stagger-2 flex justify-center py-4 lg:col-span-5 lg:justify-end">
              <div className="relative flex items-center justify-center p-6">
                {/* Rotating luminous white & pen-blue orbital rings */}
                <span
                  aria-hidden="true"
                  className="ai-hero-orbit pointer-events-none absolute inset-0 rounded-full border-2 border-dashed border-[#60a5fa]/55"
                />
                <span
                  aria-hidden="true"
                  className="ai-hero-orbit-rev pointer-events-none absolute inset-3 rounded-full border border-[#0b3ba8]/30"
                >
                  <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-[#0b3ba8] shadow-[0_0_12px_#3b82f6]" />
                  <span className="absolute -bottom-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-white ring-2 ring-[#60a5fa] shadow-[0_0_10px_#60a5fa]" />
                </span>
                <div className="ai-mascot-float relative overflow-hidden rounded-[2rem] border border-[#bfdbfe] bg-white p-3">
                  <img
                    src={STUDIO_IMAGE_PATHS.robotCenterpiece}
                    alt="Mascote Assistente A I.A DO DIGITAL"
                    referrerPolicy="no-referrer"
                    className="h-[260px] w-[260px] rounded-[1.5rem] bg-white object-contain sm:h-[310px] sm:w-[310px] lg:h-[340px] lg:w-[340px]"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Continuous flowing blue/white energy wave ribbon */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 overflow-hidden opacity-75">
          <div className="ai-wave-track flex h-full w-[200%]">
            <svg viewBox="0 0 1440 80" preserveAspectRatio="none" className="h-full w-1/2">
              <path
                d="M0,44 C240,8 480,76 720,42 C960,8 1200,72 1440,40 L1440,80 L0,80 Z"
                fill="rgba(11,59,168,0.12)"
              />
              <path
                d="M0,54 C300,26 560,78 860,48 C1120,24 1280,68 1440,46"
                fill="none"
                stroke="rgba(37,99,235,0.45)"
                strokeWidth="2"
              />
            </svg>
            <svg viewBox="0 0 1440 80" preserveAspectRatio="none" className="h-full w-1/2">
              <path
                d="M0,44 C240,8 480,76 720,42 C960,8 1200,72 1440,40 L1440,80 L0,80 Z"
                fill="rgba(11,59,168,0.12)"
              />
              <path
                d="M0,54 C300,26 560,78 860,48 C1120,24 1280,68 1440,46"
                fill="none"
                stroke="rgba(37,99,235,0.45)"
                strokeWidth="2"
              />
            </svg>
          </div>
        </div>
      </section>

      {/* ACESSO RÁPIDO ÀS PRINCIPAIS ÁREAS */}
      <section className="mx-auto w-full max-w-5xl px-5 pt-10">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold text-[var(--foreground)]">
              Acesso Rápido às Ferramentas
            </h2>
            <span className="text-xs text-[var(--muted-foreground)]">6 áreas rápidas</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {QUICK_AREAS.map((area, idx) => {
              const Icon = area.icon;
              let badge: { label: string; active: boolean } | null = null;
              if (area.route === "estudo") {
                const isOk = account.estudoDigitalActive;
                badge = isOk ? { label: "Ativo", active: true } : { label: "R$ 19,90 · Avulso", active: false };
              } else if (area.route === "sites") {
                const isOk = account.criacaoSitesActive;
                badge = isOk ? { label: "Ativo", active: true } : { label: "R$ 34,90 · Avulso", active: false };
              } else if (area.route === "tools_central") {
                const isOk = account.centralFerramentasActive;
                badge = isOk ? { label: "Ativo", active: true } : { label: "R$ 19,90 · Avulso", active: false };
              }
              const stagger = `ai-stagger-${Math.min(6, idx + 1)}`;

              return (
                <button
                  key={area.route}
                  type="button"
                  onClick={() => onNavigate(area.route)}
                  className={`ai-float-card ai-icon-hover ${stagger} relative flex cursor-pointer flex-col items-start rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 text-left`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#dfeefd] to-[#bfdbfe] text-[#0b3ba8]">
                      <Icon className="h-4 w-4" />
                    </span>
                    {badge && (
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono-tech text-[9px] font-bold ${
                          badge.active
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-red-50 text-red-700 border border-red-200"
                        }`}
                      >
                        {badge.label}
                      </span>
                    )}
                  </div>
                  <p className="mt-3 font-display text-sm font-bold text-[var(--foreground)]">{area.title}</p>
                  <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">{area.desc}</p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* PROJETOS E ARQUIVOS RECENTES + NOVIDADES E AVISOS */}
      <section className="mx-auto w-full max-w-5xl px-5 pt-10">
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-[var(--foreground)]">
                Projetos e Arquivos Recentes
              </h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate("projects")}
                  className="cursor-pointer text-xs font-bold text-[#0b3ba8] hover:underline"
                >
                  Meus Projetos
                </button>
                <span className="text-xs text-[var(--muted-foreground)]">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate("library")}
                  className="cursor-pointer text-xs font-bold text-[#0b3ba8] hover:underline"
                >
                  Biblioteca ({library.length})
                </button>
              </div>
            </div>

            {recentProjects.length === 0 && library.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-[var(--border)] p-5 text-center">
                <p className="text-xs text-[var(--muted-foreground)]">
                  Suas criações recentes (imagens, sites, ebooks, vídeos e textos) aparecerão aqui para acesso rápido.
                </p>
              </div>
            ) : (
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {recentProjects.slice(0, 2).map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => onNavigate("projects")}
                    className="flex cursor-pointer flex-col rounded-2xl border border-[var(--border)] bg-[var(--background)] p-3 text-left hover:border-[#0b3ba8]"
                  >
                    <span className="font-mono-tech text-[10px] font-bold uppercase text-[#0b3ba8]">
                      Projeto · {proj.category}
                    </span>
                    <span className="mt-1 truncate font-display text-xs font-bold text-[var(--foreground)]">
                      {proj.name}
                    </span>
                  </button>
                ))}
                {library.slice(0, 4 - Math.min(2, recentProjects.length)).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenLibraryItem(item)}
                    className="flex cursor-pointer flex-col rounded-2xl border border-[var(--border)] bg-[var(--background)] p-3 text-left hover:border-[#0b3ba8]"
                  >
                    <span className="font-mono-tech text-[10px] font-bold uppercase text-[#0b3ba8]">
                      Arquivo · {item.kind}
                    </span>
                    <span className="mt-1 truncate font-display text-xs font-bold text-[var(--foreground)]">
                      {item.title}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 lg:col-span-5">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#0b3ba8]" />
              <h2 className="font-display text-base font-extrabold text-[var(--foreground)]">
                Novidades & Avisos Importantes
              </h2>
            </div>
            <div className="space-y-2.5 text-xs text-[var(--muted-foreground)]">
              <div className="rounded-2xl bg-[var(--background)] p-3">
                <p className="font-bold text-[var(--foreground)]">Novas áreas integradas</p>
                <p className="mt-0.5">
                  Agora você conta com Criação de Sites, Central de IA, Central de Ferramentas, Meus Projetos e Comunidade Digital com Grupos Digitais no mesmo painel.
                </p>
              </div>
              <div className="rounded-2xl bg-[var(--background)] p-3">
                <p className="font-bold text-[var(--foreground)]">Seus arquivos estão protegidos</p>
                <p className="mt-0.5">
                  Trabalhamos exclusivamente com entrega digital. Seus arquivos e projetos salvos na Biblioteca ficam sempre protegidos na sua conta.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FERRAMENTAS EMPRESARIAIS */}
      <section className="mx-auto w-full max-w-5xl px-5 py-12 lg:py-16">
        <div className="max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0b3ba8]">
            Ferramentas empresariais
          </p>
          <h2 className="mt-2 font-display text-[clamp(1.85rem,4vw,2.6rem)] font-extrabold tracking-tight text-[var(--foreground)]">
            O que você precisa hoje?
          </h2>
          <p className="mt-2.5 text-[15.5px] leading-relaxed text-[var(--muted-foreground)]">
            Cada ferramenta termina em uma tela de revisão. Você confere, edita se quiser e finaliza pelo WhatsApp.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BUSINESS_TOOLS.map((tool, idx) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.title}
                type="button"
                onClick={() => onOpenChatWithPrompt(tool.prompt)}
                className={`ai-float-card ai-icon-hover ai-stagger-${Math.min(6, idx + 1)} group flex cursor-pointer flex-col rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 text-left`}
              >
                <div className="flex items-start justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#dfeefd] text-[#0b3ba8]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-[var(--muted-foreground)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#0b3ba8]" />
                </div>
                <h3 className="mt-5 font-display text-[17px] font-bold text-[var(--foreground)]">
                  {tool.title}
                </h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--muted-foreground)]">
                  {tool.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* BRAND SHOWCASE CARDS */}
      <section className="mx-auto w-full max-w-5xl px-5 pb-16 lg:pb-24">
        <div className="grid gap-5 md:grid-cols-2">
          <button
            type="button"
            onClick={() => onOpenBrandTab("artes")}
            className="ph-artes-card group flex min-h-[250px] cursor-pointer flex-col justify-between rounded-[2rem] p-8 text-left text-white shadow-sm transition-transform hover:-translate-y-0.5"
          >
            <div>
              <Sparkles className="h-6 w-6 text-white/95" />
              <h3 className="mt-5 font-display text-2xl font-extrabold uppercase tracking-tight">
                PH DIGITAL ARTES
              </h3>
              <p className="mt-2.5 max-w-sm text-[14.5px] leading-relaxed text-white/90">
                PH DIGITAL ARTES, O MELHOR DO DIGITAL É AQUI!
              </p>
            </div>
            <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-white">
              Ver serviços e preços
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenBrandTab("prompt")}
            className="ph-prompt-card group flex min-h-[250px] cursor-pointer flex-col justify-between rounded-[2rem] p-8 text-left text-white shadow-sm transition-transform hover:-translate-y-0.5"
          >
            <div>
              <PackageSearch className="h-6 w-6 text-[#9b4dff]" />
              <h3 className="mt-5 font-display text-2xl font-extrabold uppercase tracking-tight">
                PH PROMPT
              </h3>
              <p className="mt-2.5 max-w-sm text-[14.5px] leading-relaxed text-white/75">
                Coleções e pacotes de prompts para inteligência artificial.
              </p>
            </div>
            <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-[#9b4dff]">
              Ver coleções e combos
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
