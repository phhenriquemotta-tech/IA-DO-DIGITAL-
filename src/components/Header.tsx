import { useState } from "react";
import { Bell, Crown, Menu, User, X } from "lucide-react";
import { STUDIO_IMAGE_PATHS, type AppRoute, type UserAccountState } from "../types/studio";

export type MenuActionId =
  | "home"
  | "studio"
  | "estudo"
  | "sites"
  | "ai_central"
  | "tools_central"
  | "projects"
  | "library"
  | "community"
  | "account"
  | "support"
  | "creator";

interface HeaderProps {
  route: AppRoute;
  account: UserAccountState;
  unreadNotifications?: number;
  onOpenNotifications?: () => void;
  onNavigate: (action: MenuActionId) => void;
}

const MENU_TABS: Array<{ id: MenuActionId; label: string }> = [
  { id: "home", label: "Início" },
  { id: "studio", label: "Criação Digital" },
  { id: "estudo", label: "Estudo Digital" },
  { id: "sites", label: "Criação de Sites" },
  { id: "ai_central", label: "Central de IA" },
  { id: "tools_central", label: "Central de Ferramentas" },
  { id: "projects", label: "Meus Projetos" },
  { id: "library", label: "Minha Biblioteca" },
  { id: "community", label: "Comunidade Digital" },
  { id: "account", label: "Meu Plano" },
  { id: "support", label: "Ajuda e Suporte" },
];

const TOP_QUICK_TABS = MENU_TABS.slice(0, 6);

export function Header({
  route,
  account,
  unreadNotifications = 0,
  onOpenNotifications,
  onNavigate,
}: HeaderProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isActive = (id: MenuActionId) => {
    if (id === "home") return route === "home" || route === "brands" || route === "news";
    if (id === "studio") return route === "studio" || route === "tools";
    if (id === "estudo") return route === "estudo";
    if (id === "sites") return route === "sites";
    if (id === "ai_central") return route === "ai_central" || route === "chat";
    if (id === "tools_central") return route === "tools_central" || route === "extras";
    if (id === "projects") return route === "projects";
    if (id === "library") return route === "library";
    if (id === "community") return route === "community";
    if (id === "account") return route === "account";
    if (id === "support") return route === "support" || route === "tracking";
    return false;
  };

  const handleSelect = (id: MenuActionId) => {
    setDrawerOpen(false);
    onNavigate(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <header className="ai-glass sticky top-0 z-40 overflow-hidden border-b border-[var(--border)]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-5">
          <button
            type="button"
            onClick={() => handleSelect("home")}
            className="ai-icon-hover flex shrink-0 cursor-pointer items-center gap-3 text-left transition-transform hover:scale-[1.01]"
          >
            <span className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center">
              <span
                aria-hidden="true"
                className="ai-scan-ring absolute -inset-0.5 rounded-full border-2 border-transparent"
                style={{ borderTopColor: "#0b3ba8", borderRightColor: "#60a5fa" }}
              />
              <span className="ai-logo-pulse relative inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-[#bfdbfe] bg-white shadow-[0_0_16px_rgba(11,59,168,0.28)]">
                <img
                  src={STUDIO_IMAGE_PATHS.mascot}
                  alt="Mascote A I.A DO DIGITAL"
                  referrerPolicy="no-referrer"
                  className="h-full w-full scale-[1.8] object-cover object-[50%_33%]"
                />
              </span>
            </span>
            <div className="leading-tight">
              <p className="font-display text-[15px] font-extrabold tracking-tight text-[var(--foreground)]">
                A I.A DO DIGITAL
              </p>
              <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#0b3ba8] dark:text-[#93c5fd]">
                PH DIGITAL ARTES · PH PROMPT
              </p>
            </div>
          </button>

          <nav className="hidden items-center gap-1.5 xl:flex" aria-label="Atalhos principais">
            {TOP_QUICK_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`cursor-pointer whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isActive(item.id)
                    ? "bg-[#0b3ba8] text-white"
                    : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            {onOpenNotifications && (account.authenticated || account.isCreator) && (
              <button
                type="button"
                onClick={onOpenNotifications}
                title="Notificações da Comunidade Digital"
                aria-label={`Notificações${unreadNotifications > 0 ? ` (${unreadNotifications} não lidas)` : ""}`}
                className="relative inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] transition-colors hover:bg-[var(--muted)]"
              >
                <Bell className="h-4 w-4 text-[#0b3ba8]" />
                {unreadNotifications > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-extrabold text-white shadow-xs">
                    {unreadNotifications > 99 ? "99+" : unreadNotifications}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSelect(account.isCreator ? "creator" : "account")}
              className={`hidden cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-2xl border px-3 py-2 text-xs font-semibold transition-colors sm:inline-flex ${
                route === "account" || route === "creator"
                  ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                  : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted)]"
              }`}
            >
              {account.isCreator ? (
                <Crown className="h-3.5 w-3.5 text-[#0b3ba8]" />
              ) : account.profile?.avatarUrl ? (
                <img
                  src={account.profile.avatarUrl}
                  alt={account.user?.name || "Perfil"}
                  className="h-5 w-5 rounded-full border border-[#dbe6f5] object-cover"
                />
              ) : (
                <User className="h-3.5 w-3.5 text-[#0b3ba8]" />
              )}
              {account.isCreator
                ? "I.A DO CRIADOR"
                : account.authenticated
                ? account.user?.name.split(" ")[0]
                : "Meu Plano"}
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Abrir menu completo"
              className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-3.5 text-xs font-bold text-[var(--foreground)] transition-colors hover:bg-[var(--muted)]"
            >
              <Menu className="h-4 w-4" />
              <span className="hidden sm:inline">Menu (11)</span>
            </button>
          </div>
        </div>
        <div className="pointer-events-none relative h-[2px] w-full overflow-hidden bg-[#dbeafe]/70 dark:bg-blue-950/60">
          <div className="ai-header-beam h-full w-1/3 bg-gradient-to-r from-transparent via-[#0b3ba8] to-transparent dark:via-[#60a5fa]" />
        </div>
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Menu principal">
          <div
            className="fixed inset-0 bg-slate-950/35 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[min(86vw,340px)] flex-col overflow-y-auto bg-[var(--card)] px-6 py-5 shadow-2xl">
            <div className="relative flex items-center justify-center pb-4">
              <h2 className="font-display text-lg font-bold text-[var(--foreground)]">Menu Principal</h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Fechar menu"
                className="absolute right-0 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-[#7eb0df] text-[#0b3ba8] transition-colors hover:bg-[var(--accent)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="flex flex-col gap-1" aria-label="Menu completo com 11 abas">
              {MENU_TABS.map((item, idx) => {
                const active = isActive(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-2xl px-4 py-2.5 text-left text-[13.5px] transition-colors ${
                      active
                        ? "bg-[#0b3ba8] font-semibold text-white"
                        : "font-medium text-[var(--foreground)] hover:bg-[var(--muted)]"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span>{item.label}</span>
                      {item.id === "community" && unreadNotifications > 0 && (
                        <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                          {unreadNotifications > 99 ? "99+" : unreadNotifications}
                        </span>
                      )}
                    </span>
                    <span className={`font-mono-tech text-[10px] ${active ? "text-white/75" : "text-[var(--muted-foreground)]"}`}>
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-auto space-y-3 border-t border-[var(--border)] pt-4 text-xs text-[var(--muted-foreground)]">
              <button
                type="button"
                onClick={() => handleSelect("creator")}
                className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border px-4 py-2.5 text-left text-xs font-bold transition-colors ${
                  route === "creator"
                    ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                    : "border-[#dbe6f5] bg-[#f8fbff] text-[#081120] hover:bg-[#dfeefd]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Crown className="h-4 w-4 text-[#0b3ba8]" />
                  <span>I.A DO CRIADOR</span>
                </span>
                <span className="font-mono-tech text-[10px] text-[#0b3ba8]">
                  {account.isCreator ? "ATIVO" : "EXCLUSIVO"}
                </span>
              </button>

              {account.authenticated ? (
                <div className="flex items-center gap-2.5">
                  {account.profile?.avatarUrl && (
                    <img
                      src={account.profile.avatarUrl}
                      alt={account.user?.name || "Perfil"}
                      className="h-8 w-8 shrink-0 rounded-full border border-[#dbe6f5] object-cover"
                    />
                  )}
                  <p>
                    Conectado como <strong className="text-[var(--foreground)]">{account.user?.name}</strong>
                    {account.profile?.handle ? ` (@${account.profile.handle})` : ""} · Plano{" "}
                    {account.plan.replace("_", " ").toUpperCase()}
                  </p>
                </div>
              ) : (
                <p>Visitante · Entre em Meu Plano para ativar sua conta ou código.</p>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
