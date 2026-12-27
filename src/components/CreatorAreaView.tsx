import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  BadgeCheck,
  Ban,
  BookOpen,
  Check,
  Copy,
  Crown,
  Globe,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Lock,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Unlock,
  Users,
  Video,
} from "lucide-react";
import type {
  ActivationCodeRecord,
  ActivationTarget,
  AppRoute,
  CommercialKnowledgeBase,
  CommunityPost,
  CreatorProfileReviewItem,
  DigitalGroup,
  ModerationLog,
  ModerationReport,
  StudioToolId,
  SubscriptionPlanTier,
  UserAccountState,
  VerifiedRequirementsConfig,
} from "../types/studio";
import { safeFetchJson } from "../lib/api";
import { setCloudProfileVerified } from "../lib/cloudSync";

interface CreatorAreaViewProps {
  account: UserAccountState;
  onAccountUpdated: (next: UserAccountState) => void;
  onNavigate: (route: AppRoute) => void;
  onOpenTool: (tool: StudioToolId) => void;
  onOpenChatWithPrompt: (prompt: string) => void;
  onOpenOfficialProfile?: (mode?: "profile" | "digichat") => void;
}

interface CreatorStats {
  totalUsers: number;
  activePaidUsers?: number;
  activeEstudoUsers: number;
  totalCodes: number;
  redeemedCodes: number;
  communityPosts?: number;
  reportedPosts?: number;
  openReports?: number;
  totalGroups?: number;
  totalProfiles?: number;
  verifiedCount?: number;
}

interface CreatorUserItem {
  id: string;
  name: string;
  email: string;
  plan: SubscriptionPlanTier;
  planStatus: string;
  planExpiresAt: string | null;
  estudoDigitalExpiresAt: string | null;
  suspended: boolean;
  usage: { images: number; videos: number; ebooks: number };
  createdAt: string;
}

interface ServerErrorLogItem {
  id: string;
  route: string;
  message: string;
  createdAt: string;
}

type CreatorTabId = "overview" | "profiles" | "users" | "codes" | "community" | "kb" | "tools";

export function CreatorAreaView({
  account,
  onAccountUpdated,
  onNavigate,
  onOpenTool,
  onOpenChatWithPrompt,
  onOpenOfficialProfile,
}: CreatorAreaViewProps) {
  const [passkey, setPasskey] = useState("");
  const [creatorError, setCreatorError] = useState("");
  const [creatorLoading, setCreatorLoading] = useState(false);
  const [creatorTab, setCreatorTab] = useState<CreatorTabId>("overview");

  const [creatorCodes, setCreatorCodes] = useState<ActivationCodeRecord[]>([]);
  const [creatorUsers, setCreatorUsers] = useState<CreatorUserItem[]>([]);
  const [creatorPosts, setCreatorPosts] = useState<CommunityPost[]>([]);
  const [creatorProfiles, setCreatorProfiles] = useState<CreatorProfileReviewItem[]>([]);
  const [verifiedReqs, setVerifiedReqs] = useState<VerifiedRequirementsConfig>({
    minFollowers: 50,
    minPosts: 5,
    requireAvatarAndBio: true,
    requireNoReports: true,
  });
  const [profileSearch, setProfileSearch] = useState("");
  const [profileFilter, setProfileFilter] = useState<"all" | "verified" | "eligible">("all");
  const [verifyingUserId, setVerifyingUserId] = useState("");
  const [verifyFeedback, setVerifyFeedback] = useState("");
  const [creatorLogs, setCreatorLogs] = useState<ServerErrorLogItem[]>([]);
  const [creatorTools, setCreatorTools] = useState<Record<string, boolean>>({});
  const [creatorStats, setCreatorStats] = useState<CreatorStats | null>(null);
  const [moderationReports, setModerationReports] = useState<ModerationReport[]>([]);
  const [moderationLogs, setModerationLogs] = useState<ModerationLog[]>([]);
  const [digitalGroups, setDigitalGroups] = useState<DigitalGroup[]>([]);
  const [knowledgeBase, setKnowledgeBase] = useState<CommercialKnowledgeBase | null>(null);
  const [kbSaving, setKbSaving] = useState(false);
  const [kbSyncing, setKbSyncing] = useState(false);
  const [kbFeedback, setKbFeedback] = useState("");

  const [newCodeTarget, setNewCodeTarget] = useState<ActivationTarget>("estudo_digital");
  const [newCodeDays, setNewCodeDays] = useState(30);
  const [newCodeNote, setNewCodeNote] = useState("");
  const [copiedCode, setCopiedCode] = useState("");
  const [copiedCreatorLink, setCopiedCreatorLink] = useState(false);
  const [userPlanEdits, setUserPlanEdits] = useState<
    Record<string, { plan: SubscriptionPlanTier; planDays: number; estudoDays: string }>
  >({});

  const creatorExclusiveUrl = useMemo(() => {
    if (typeof window === "undefined") return "/ia-do-criador";
    return `${window.location.origin}/ia-do-criador`;
  }, []);

  const loadCreatorDashboard = useCallback(async () => {
    if (!account.isCreator) return;
    try {
      const data = await safeFetchJson<{
        codes: ActivationCodeRecord[];
        users: CreatorUserItem[];
        communityPosts: CommunityPost[];
        communityProfiles?: CreatorProfileReviewItem[];
        verifiedRequirements?: VerifiedRequirementsConfig;
        moderationReports?: ModerationReport[];
        moderationLogs?: ModerationLog[];
        digitalGroups?: DigitalGroup[];
        knowledgeBase?: CommercialKnowledgeBase;
        errorLogs: ServerErrorLogItem[];
        toolSettings: Record<string, boolean>;
        stats: CreatorStats;
      }>("/api/creator/dashboard");
      setCreatorCodes(data.codes || []);
      setCreatorUsers(data.users || []);
      setCreatorPosts(data.communityPosts || []);
      setCreatorProfiles(data.communityProfiles || []);
      if (data.verifiedRequirements) setVerifiedReqs(data.verifiedRequirements);
      setModerationReports(data.moderationReports || []);
      setModerationLogs(data.moderationLogs || []);
      setDigitalGroups(data.digitalGroups || []);
      if (data.knowledgeBase) setKnowledgeBase(data.knowledgeBase);
      setCreatorLogs(data.errorLogs || []);
      setCreatorTools(data.toolSettings || {});
      setCreatorStats(data.stats || null);
    } catch {
      // ignore transient dashboard errors
    }
  }, [account.isCreator]);

  const handleToggleVerified = async (userId: string, currentVerified: boolean) => {
    setVerifyingUserId(userId);
    setVerifyFeedback("");
    try {
      const res = await safeFetchJson<{ ok: boolean; verified: boolean }>(
        `/api/creator/profiles/${userId}/verify`,
        {
          method: "POST",
          body: JSON.stringify({ verified: !currentVerified }),
        },
      );
      setCreatorProfiles((prev) =>
        prev.map((p) => (p.userId === userId ? { ...p, verified: res.verified } : p)),
      );
      void setCloudProfileVerified(userId, res.verified).catch(() => undefined);
      setVerifyFeedback(
        res.verified
          ? "Selo Digital Verificado concedido com sucesso!"
          : "Selo Digital Verificado removido.",
      );
      void loadCreatorDashboard();
    } catch (err) {
      setVerifyFeedback(
        err instanceof Error ? err.message : "Não foi possível atualizar o selo verificado.",
      );
    } finally {
      setVerifyingUserId("");
    }
  };

  const filteredProfiles = useMemo(() => {
    const q = profileSearch.trim().toLowerCase();
    return creatorProfiles.filter((prof) => {
      if (profileFilter === "verified" && !prof.verified) return false;
      if (profileFilter === "eligible" && !prof.eligibleForVerified) return false;
      if (!q) return true;
      return (
        prof.name.toLowerCase().includes(q) ||
        prof.handle.toLowerCase().includes(q) ||
        prof.email.toLowerCase().includes(q)
      );
    });
  }, [creatorProfiles, profileFilter, profileSearch]);

  useEffect(() => {
    if (account.isCreator) {
      void loadCreatorDashboard();
    }
  }, [account.isCreator, loadCreatorDashboard]);

  const handleUnlockCreator = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatorLoading(true);
    setCreatorError("");
    try {
      const next = await safeFetchJson<UserAccountState>("/api/creator/unlock", {
        method: "POST",
        body: JSON.stringify({ passkey }),
      });
      onAccountUpdated(next);
      setPasskey("");
    } catch (err) {
      setCreatorError(err instanceof Error ? err.message : "Chave incorreta.");
    } finally {
      setCreatorLoading(false);
    }
  };

  const handleLockCreator = async () => {
    const next = await safeFetchJson<UserAccountState>("/api/creator/lock", {
      method: "POST",
    });
    onAccountUpdated(next);
  };

  const handleCopyCreatorLink = async () => {
    try {
      await navigator.clipboard.writeText(creatorExclusiveUrl);
      setCopiedCreatorLink(true);
      window.setTimeout(() => setCopiedCreatorLink(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleGenerateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatorLoading(true);
    try {
      await safeFetchJson("/api/creator/codes", {
        method: "POST",
        body: JSON.stringify({
          target: newCodeTarget,
          durationDays: newCodeDays,
          note: newCodeNote.trim(),
        }),
      });
      setNewCodeNote("");
      await loadCreatorDashboard();
    } finally {
      setCreatorLoading(false);
    }
  };

  const handleRevokeCode = async (code: string) => {
    await safeFetchJson(`/api/creator/codes/${encodeURIComponent(code)}`, {
      method: "DELETE",
    });
    await loadCreatorDashboard();
  };

  const handleAdminUpdateUserPlan = async (u: CreatorUserItem) => {
    const draft = userPlanEdits[u.id] || { plan: u.plan, planDays: 30, estudoDays: "" };
    await safeFetchJson(`/api/creator/users/${u.id}/plan`, {
      method: "POST",
      body: JSON.stringify({
        plan: draft.plan,
        planDays: draft.planDays,
        estudoDays: draft.estudoDays.trim() === "" ? undefined : Number(draft.estudoDays),
      }),
    });
    await loadCreatorDashboard();
  };

  const handleAdminSuspendUser = async (userId: string) => {
    await safeFetchJson(`/api/creator/users/${userId}/suspend`, { method: "POST" });
    await loadCreatorDashboard();
  };

  const handleAdminToggleTool = async (key: string) => {
    const nextSettings = { ...creatorTools, [key]: !(creatorTools[key] !== false) };
    setCreatorTools(nextSettings);
    await safeFetchJson("/api/creator/tools", {
      method: "PUT",
      body: JSON.stringify({ toolSettings: nextSettings }),
    });
    await loadCreatorDashboard();
  };

  const handleAdminFeaturePost = async (postId: string) => {
    await safeFetchJson(`/api/creator/community/${postId}/feature`, { method: "POST" });
    await loadCreatorDashboard();
  };

  const handleAdminDeletePost = async (postId: string) => {
    await safeFetchJson(`/api/community/${postId}`, { method: "DELETE" });
    await loadCreatorDashboard();
  };

  const handleResolveReport = async (reportId: string, status: "resolved" | "dismissed") => {
    await safeFetchJson(`/api/creator/reports/${reportId}/resolve`, {
      method: "POST",
      body: JSON.stringify({ status }),
    });
    await loadCreatorDashboard();
  };

  const handleSaveKnowledgeBase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!knowledgeBase) return;
    setKbSaving(true);
    setKbFeedback("");
    try {
      const res = await safeFetchJson<{ ok: boolean; knowledgeBase: CommercialKnowledgeBase }>(
        "/api/creator/knowledge-base",
        {
          method: "PUT",
          body: JSON.stringify({ knowledgeBase }),
        },
      );
      if (res.knowledgeBase) setKnowledgeBase(res.knowledgeBase);
      setKbFeedback("Base comercial das duas marcas salva e aplicada ao Chat da I.A!");
    } catch (err) {
      setKbFeedback(err instanceof Error ? err.message : "Erro ao salvar base comercial.");
    } finally {
      setKbSaving(false);
    }
  };

  const handleSyncKnowledgeBase = async () => {
    setKbSyncing(true);
    setKbFeedback("");
    try {
      const res = await safeFetchJson<{
        ok: boolean;
        knowledgeBase: CommercialKnowledgeBase;
        checkedSites?: Array<{ url: string; reachable: boolean }>;
      }>("/api/creator/knowledge-base/sync", {
        method: "POST",
      });
      if (res.knowledgeBase) setKnowledgeBase(res.knowledgeBase);
      setKbFeedback(
        `Sincronização concluída (${res.checkedSites?.filter((s) => s.reachable).length ?? 0}/2 sites verificados).`,
      );
    } catch (err) {
      setKbFeedback(err instanceof Error ? err.message : "Erro ao sincronizar sites oficiais.");
    } finally {
      setKbSyncing(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      {/* Cabeçalho Exclusivo I.A DO CRIADOR */}
      <div className="overflow-hidden rounded-3xl border border-[#dbe6f5] bg-gradient-to-br from-[#081120] via-[#0b3ba8] to-[#1e40af] p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[#bae6fd]">
              <Crown className="h-3.5 w-3.5 text-amber-300" />
              Área Exclusiva do Criador · Acesso Mestre
            </span>
            <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              I.A DO CRIADOR
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-white/85 sm:text-sm">
              Painel exclusivo do fundador da plataforma <strong>A I.A DO DIGITAL</strong> para
              criação ilimitada em todas as ferramentas, gestão de planos e usuários, geração de
              códigos de ativação, moderação da Comunidade Digital e controle completo dos módulos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyCreatorLink()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-xs hover:bg-white/25"
            >
              {copiedCreatorLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                  Link /ia-do-criador copiado!
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" />
                  Copiar link exclusivo
                </>
              )}
            </button>

            {account.isCreator && (
              <button
                type="button"
                onClick={() => void handleLockCreator()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-white px-3.5 py-2 text-xs font-extrabold text-[#081120] hover:bg-[#f4f8fd]"
              >
                <Lock className="h-3.5 w-3.5" />
                Bloquear Modo Criador
              </button>
            )}
          </div>
        </div>
      </div>

      {!account.isCreator ? (
        <div className="mx-auto max-w-xl rounded-3xl border border-[#dbe6f5] bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#dfeefd] text-[#0b3ba8]">
              <Crown className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#081120]">
                Desbloquear I.A DO CRIADOR
              </h2>
              <p className="text-xs text-[#5b6d87]">
                {account.creatorConfigured
                  ? "Digite sua chave secreta mestre para liberar o painel e o modo sem limites."
                  : "Primeiro acesso: defina sua chave secreta mestre (mínimo 4 caracteres)."}
              </p>
            </div>
          </div>

          <form onSubmit={handleUnlockCreator} className="mt-5 space-y-3">
            <input
              type="password"
              value={passkey}
              onChange={(e) => setPasskey(e.target.value)}
              placeholder={
                account.creatorConfigured
                  ? "Digite a chave secreta da I.A DO CRIADOR"
                  : "Defina e destrave sua chave mestre (mín. 4 caracteres)"
              }
              className="w-full rounded-2xl border border-[#dbe6f5] bg-[#f8fafc] px-4 py-3 text-sm text-[#081120] focus:border-[#0b3ba8] focus:bg-white focus:outline-none"
            />
            {creatorError && (
              <p className="text-xs font-bold text-rose-600">{creatorError}</p>
            )}
            <button
              type="submit"
              disabled={creatorLoading || passkey.trim().length < 4}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#0b3ba8] px-5 py-3 text-sm font-extrabold text-white hover:bg-[#092f87] disabled:opacity-50"
            >
              <Unlock className="h-4 w-4" />
              {creatorLoading ? "Validando acesso..." : "Entrar na I.A DO CRIADOR"}
            </button>
          </form>
        </div>
      ) : (
        <>
          {/* Atalhos Exclusivos Sem Limites + IA do Criador */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="rounded-3xl border border-[#dbe6f5] bg-white p-5 shadow-xs lg:col-span-7">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-extrabold text-[#081120]">
                    Criação Ilimitada do Criador
                  </h2>
                  <p className="text-xs text-[#5b6d87]">
                    Modo Criador ativo: todos os limites mensais de geração estão liberados para
                    você.
                  </p>
                </div>
                <span className="rounded-full bg-emerald-100 px-3 py-1 font-mono-tech text-[10px] font-extrabold text-emerald-700">
                  SEM LIMITES
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => onOpenTool("image")}
                  className="flex cursor-pointer items-center gap-2 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-3 text-left text-xs font-bold text-[#081120] hover:bg-[#dfeefd]"
                >
                  <ImageIcon className="h-4 w-4 text-[#0b3ba8]" />
                  Artes & Imagens
                </button>
                <button
                  type="button"
                  onClick={() => onOpenTool("video")}
                  className="flex cursor-pointer items-center gap-2 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-3 text-left text-xs font-bold text-[#081120] hover:bg-[#dfeefd]"
                >
                  <Video className="h-4 w-4 text-[#0b3ba8]" />
                  Estúdio de Vídeos
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("sites")}
                  className="flex cursor-pointer items-center gap-2 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-3 text-left text-xs font-bold text-[#081120] hover:bg-[#dfeefd]"
                >
                  <Globe className="h-4 w-4 text-[#0b3ba8]" />
                  Criar Sites HTML
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("estudo")}
                  className="flex cursor-pointer items-center gap-2 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-3 text-left text-xs font-bold text-[#081120] hover:bg-[#dfeefd]"
                >
                  <Sparkles className="h-4 w-4 text-[#0b3ba8]" />
                  Estudo Digital
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("community")}
                  className="flex cursor-pointer items-center gap-2 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-3 text-left text-xs font-bold text-[#081120] hover:bg-[#dfeefd]"
                >
                  <Users className="h-4 w-4 text-[#0b3ba8]" />
                  Comunidade Digital
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenOfficialProfile ? onOpenOfficialProfile("profile") : onNavigate("community")
                  }
                  className="flex cursor-pointer items-center gap-2 rounded-2xl border border-[#0b3ba8]/30 bg-[#dfeefd] p-3 text-left text-xs font-extrabold text-[#0b3ba8] hover:bg-[#cbe3fc]"
                >
                  <Crown className="h-4 w-4 shrink-0" />
                  Perfil Oficial @iadodigital
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenOfficialProfile ? onOpenOfficialProfile("digichat") : onNavigate("community")
                  }
                  className="flex cursor-pointer items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 p-3 text-left text-xs font-extrabold text-emerald-800 hover:bg-emerald-100"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  DigiChat Oficial
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("ai_central")}
                  className="flex cursor-pointer items-center gap-2 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-3 text-left text-xs font-bold text-[#081120] hover:bg-[#dfeefd]"
                >
                  <Sparkles className="h-4 w-4 text-[#0b3ba8]" />
                  Central de IA
                </button>
              </div>
            </div>

            <div className="rounded-3xl border border-[#dbe6f5] bg-white p-5 shadow-xs lg:col-span-5">
              <h2 className="font-display text-base font-extrabold text-[#081120]">
                Comandos Estratégicos I.A DO CRIADOR
              </h2>
              <p className="mt-0.5 text-xs text-[#5b6d87]">
                Abra a Central de IA com prompts exclusivos de gestão, vendas e crescimento:
              </p>
              <div className="mt-3 space-y-2">
                {[
                  "Crie uma campanha completa de divulgação para a plataforma A I.A DO DIGITAL e o Estudo Digital.",
                  "Gere 5 roteiros curtos estilo Reels/Shorts para publicar na Comunidade Digital e atrair novos assinantes.",
                  "Monte um script de atendimento no WhatsApp para converter clientes nos planos Plus, Premium e Digital Pro.",
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onOpenChatWithPrompt(prompt)}
                    className="block w-full cursor-pointer rounded-2xl border border-[#dbe6f5] bg-[#f4f8fd] px-3.5 py-2 text-left text-xs font-semibold text-[#0b3ba8] hover:bg-[#dfeefd]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Painel Completo de Administração */}
          <div className="space-y-5 rounded-3xl border border-[#dbe6f5] bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#f8fbff] p-4">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-[#0b3ba8]" />
                <div>
                  <p className="font-display text-sm font-extrabold text-[#081120]">
                    Painel Administrativo — I.A DO CRIADOR
                  </p>
                  <p className="text-xs text-[#5b6d87]">
                    Gestão real de usuários, planos, códigos, comunidade e ferramentas.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "overview" as CreatorTabId, label: "Visão Geral", icon: Activity },
                  { id: "profiles" as CreatorTabId, label: "Perfis & Verificado", icon: BadgeCheck },
                  { id: "users" as CreatorTabId, label: "Usuários & Planos", icon: Users },
                  { id: "codes" as CreatorTabId, label: "Códigos", icon: KeyRound },
                  { id: "community" as CreatorTabId, label: "Moderação", icon: Star },
                  { id: "kb" as CreatorTabId, label: "Base Comercial IA", icon: BookOpen },
                  { id: "tools" as CreatorTabId, label: "Ferramentas & Logs", icon: Settings },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setCreatorTab(t.id)}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                        creatorTab === t.id
                          ? "bg-[#0b3ba8] text-white"
                          : "border border-[#dbe6f5] bg-white text-[#334155]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {creatorTab === "overview" && creatorStats && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
                  {[
                    { label: "Total Usuários", val: creatorStats.totalUsers },
                    { label: "Perfis / Selo", val: `${creatorStats.totalProfiles ?? 0} / ${creatorStats.verifiedCount ?? 0}` },
                    { label: "Planos Ativos", val: creatorStats.activePaidUsers ?? 0 },
                    { label: "Estudo Ativos", val: creatorStats.activeEstudoUsers },
                    { label: "Códigos Gerados", val: creatorStats.totalCodes },
                    { label: "Resgatados", val: creatorStats.redeemedCodes },
                  {
                    label: "Posts / Denúncias",
                    val: `${creatorStats.communityPosts ?? 0} / ${creatorStats.reportedPosts ?? 0}`,
                  },
                ].map((st) => (
                  <div
                    key={st.label}
                    className="rounded-2xl border border-[#e4ebf5] bg-[#f8fbff] p-3.5"
                  >
                    <p className="text-[11px] font-semibold text-[#5b6d87]">{st.label}</p>
                    <p className="mt-1 font-mono-tech text-lg font-extrabold text-[#0b3ba8]">
                      {st.val}
                    </p>
                  </div>
                ))}
                </div>
                <button
                  type="button"
                  onClick={() => setCreatorTab("profiles")}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#bfd5f2] bg-[#f4f8fd] px-4 py-2 text-xs font-extrabold text-[#0b3ba8] hover:bg-[#dfeefd]"
                >
                  <BadgeCheck className="h-4 w-4" />
                  Ver todos os perfis e gerenciar Digital Verificado
                </button>
              </div>
            )}

            {creatorTab === "profiles" && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#bfd5f2] bg-[#f4f8fd] p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <BadgeCheck className="h-5 w-5 text-[#0b3ba8]" />
                    <h4 className="font-display text-sm font-extrabold text-[#081120]">
                      Requisitos para ganhar o selo Digital Verificado
                    </h4>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#334155]">
                      <strong className="text-[#0b3ba8]">1. Seguidores:</strong> mínimo de{" "}
                      <strong>{verifiedReqs.minFollowers} seguidores</strong> na Comunidade Digital.
                    </div>
                    <div className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#334155]">
                      <strong className="text-[#0b3ba8]">2. Conteúdo:</strong> pelo menos{" "}
                      <strong>{verifiedReqs.minPosts} publicações ou Shorts</strong> publicados.
                    </div>
                    <div className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#334155]">
                      <strong className="text-[#0b3ba8]">3. Perfil completo:</strong> foto de perfil,
                      @usuário definido e bio preenchida (≥ 15 caracteres).
                    </div>
                    <div className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#334155]">
                      <strong className="text-[#0b3ba8]">4. Boa conduta:</strong> conta ativa, sem
                      suspensão e sem denúncias em aberto.
                    </div>
                  </div>
                  <p className="mt-2.5 text-[11px] text-[#52627a]">
                    Como Criador da plataforma, você pode conceder ou remover o selo{" "}
                    <strong className="text-[#0b3ba8]">Digital Verificado</strong> manualmente para
                    qualquer perfil abaixo.
                  </p>
                </div>

                {verifyFeedback && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800">
                    {verifyFeedback}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="relative min-w-[220px] flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
                    <input
                      type="text"
                      value={profileSearch}
                      onChange={(e) => setProfileSearch(e.target.value)}
                      placeholder="Buscar perfil por nome, @usuário ou e-mail..."
                      className="w-full rounded-xl border border-[#dbe6f5] bg-white py-2 pl-9 pr-3 text-xs outline-none focus:border-[#0b3ba8]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {([
                      { id: "all", label: `Todos (${creatorProfiles.length})` },
                      {
                        id: "verified",
                        label: `Verificados (${creatorProfiles.filter((p) => p.verified).length})`,
                      },
                      {
                        id: "eligible",
                        label: `Elegíveis (${creatorProfiles.filter((p) => p.eligibleForVerified).length})`,
                      },
                    ] as const).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setProfileFilter(f.id)}
                        className={`cursor-pointer rounded-xl px-3 py-1.5 text-[11px] font-bold ${
                          profileFilter === f.id
                            ? "bg-[#0b3ba8] text-white"
                            : "border border-[#dbe6f5] bg-white text-[#334155]"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  {filteredProfiles.map((prof) => (
                    <div
                      key={prof.userId}
                      className={`rounded-2xl border p-4 shadow-xs ${
                        prof.verified
                          ? "border-[#bfd5f2] bg-[#f8fbff]"
                          : "border-[#e4ebf5] bg-white"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          {prof.avatarUrl ? (
                            <img
                              src={prof.avatarUrl}
                              alt={prof.name}
                              className="h-12 w-12 shrink-0 rounded-full border border-[#dbe6f5] object-cover"
                            />
                          ) : (
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0b3ba8] text-sm font-extrabold text-white">
                              {(prof.name || "P").slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate font-display text-sm font-extrabold text-[#081120]">
                                {prof.name}
                              </span>
                              {prof.verified && (
                                <span
                                  title="Digital Verificado"
                                  className="inline-flex items-center gap-1 rounded-full bg-[#0b3ba8] px-2 py-0.5 text-[10px] font-bold text-white"
                                >
                                  <BadgeCheck className="h-3 w-3" />
                                  Digital Verificado
                                </span>
                              )}
                              {prof.isOfficial && (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                  Oficial
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] font-semibold text-[#52627a]">
                              @{prof.handle}
                              {prof.email ? ` · ${prof.email}` : ""}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#64748b]">
                              <strong>{prof.followersCount}</strong> seguidores ·{" "}
                              <strong>{prof.postsCount}</strong> posts ({prof.shortsCount} Shorts) ·{" "}
                              <strong className={prof.eligibleForVerified ? "text-emerald-700" : "text-amber-700"}>
                                {prof.metCount}/{prof.totalRequirements} requisitos
                              </strong>
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={verifyingUserId === prof.userId}
                          onClick={() => void handleToggleVerified(prof.userId, prof.verified)}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors disabled:opacity-60 ${
                            prof.verified
                              ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                              : "bg-[#0b3ba8] text-white hover:bg-[#092f87]"
                          }`}
                        >
                          <BadgeCheck className="h-4 w-4" />
                          {verifyingUserId === prof.userId
                            ? "Salvando..."
                            : prof.verified
                            ? "Remover selo"
                            : "Conceder Digital Verificado"}
                        </button>
                      </div>

                      <div className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
                        {prof.requirements.map((req) => (
                          <div
                            key={req.key}
                            className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold ${
                              req.met
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-[#e4ebf5] bg-[#f8fafc] text-[#64748b]"
                            }`}
                          >
                            <span className="truncate">
                              {req.key === "followers"
                                ? "Seguidores"
                                : req.key === "posts"
                                ? "Publicações"
                                : req.key === "profile"
                                ? "Perfil"
                                : "Conduta"}
                            </span>
                            <span className="shrink-0 font-bold">{req.met ? "OK" : req.current}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                  {filteredProfiles.length === 0 && (
                    <p className="rounded-2xl border border-dashed border-[#cbd5e1] bg-white p-8 text-center text-xs text-[#64748b]">
                      Nenhum perfil encontrado para este filtro.
                    </p>
                  )}
                </div>
              </div>
            )}

            {creatorTab === "users" && (
              <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                {creatorUsers.map((u) => {
                  const edit = userPlanEdits[u.id] || {
                    plan: u.plan,
                    planDays: 30,
                    estudoDays: "",
                  };
                  return (
                    <div
                      key={u.id}
                      className="space-y-2.5 rounded-2xl border border-[#e4ebf5] bg-white p-3.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-[#081120]">{u.name}</span>
                          <span className="ml-2 text-[#5b6d87]">{u.email}</span>
                          <span className="ml-2 rounded bg-[#dfeefd] px-2 py-0.5 font-mono-tech text-[10px] font-bold text-[#0b3ba8]">
                            {u.planStatus} · {u.plan}
                          </span>
                        </div>
                        <span className="font-mono-tech text-[11px] text-[#5b6d87]">
                          Uso mês: {u.usage.images} img / {u.usage.videos} vid / {u.usage.ebooks} ebk
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={edit.plan}
                          onChange={(e) =>
                            setUserPlanEdits((prev) => ({
                              ...prev,
                              [u.id]: { ...edit, plan: e.target.value as SubscriptionPlanTier },
                            }))
                          }
                          className="rounded-lg border border-[#dbe6f5] bg-white px-2 py-1 text-xs font-bold text-[#081120]"
                        >
                          <option value="gratuito">Gratuito</option>
                          <option value="plus">Plus</option>
                          <option value="premium">Premium</option>
                          <option value="digital_pro">Digital Pro</option>
                        </select>
                        <input
                          type="number"
                          min={0}
                          max={365}
                          value={edit.planDays}
                          onChange={(e) =>
                            setUserPlanEdits((prev) => ({
                              ...prev,
                              [u.id]: { ...edit, planDays: Number(e.target.value) || 0 },
                            }))
                          }
                          className="w-20 rounded-lg border border-[#dbe6f5] bg-white px-2 py-1 font-mono-tech text-xs text-[#081120]"
                          title="Dias do plano"
                        />
                        <input
                          type="number"
                          placeholder="Estudo dias (opcional)"
                          value={edit.estudoDays}
                          onChange={(e) =>
                            setUserPlanEdits((prev) => ({
                              ...prev,
                              [u.id]: { ...edit, estudoDays: e.target.value },
                            }))
                          }
                          className="w-36 rounded-lg border border-[#dbe6f5] bg-white px-2 py-1 font-mono-tech text-xs text-[#081120]"
                        />
                        <button
                          type="button"
                          onClick={() => void handleAdminUpdateUserPlan(u)}
                          className="cursor-pointer rounded-lg bg-[#0b3ba8] px-3 py-1 font-bold text-white"
                        >
                          Aplicar
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleAdminSuspendUser(u.id)}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 font-bold ${
                            u.suspended
                              ? "border-emerald-300 text-emerald-700"
                              : "border-red-200 text-red-600"
                          }`}
                        >
                          <Ban className="h-3 w-3" />
                          {u.suspended ? "Reativar" : "Suspender"}
                        </button>
                      </div>
                    </div>
                  );
                })}
                {creatorUsers.length === 0 && (
                  <p className="py-4 text-center text-xs text-[#5b6d87]">
                    Nenhum usuário cadastrado ainda.
                  </p>
                )}
              </div>
            )}

            {creatorTab === "codes" && (
              <div className="space-y-4">
                <form
                  onSubmit={handleGenerateCode}
                  className="grid gap-3 rounded-2xl border border-[#e4ebf5] p-4 sm:grid-cols-12"
                >
                  <div className="sm:col-span-3">
                    <label className="text-[11px] font-semibold text-[#475569]">
                      Liberar acesso para
                    </label>
                    <select
                      value={newCodeTarget}
                      onChange={(e) => setNewCodeTarget(e.target.value as ActivationTarget)}
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-2 text-xs font-bold text-[#081120]"
                    >
                      <option value="estudo_digital">ESTUDO DIGITAL (R$ 19,90/mês)</option>
                      <option value="plus">Plano Plus</option>
                      <option value="premium">Plano Premium</option>
                      <option value="digital_pro">Plano Digital Pro</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-semibold text-[#475569]">
                      Dias de duração
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={3650}
                      value={newCodeDays}
                      onChange={(e) => setNewCodeDays(Number(e.target.value) || 30)}
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-2 font-mono-tech text-xs text-[#081120]"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="text-[11px] font-semibold text-[#475569]">
                      Observação / Cliente
                    </label>
                    <input
                      type="text"
                      value={newCodeNote}
                      onChange={(e) => setNewCodeNote(e.target.value)}
                      placeholder="Ex.: Cliente João WhatsApp"
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
                    />
                  </div>
                  <div className="flex items-end sm:col-span-3">
                    <button
                      type="submit"
                      disabled={creatorLoading}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0b3ba8] py-2 text-xs font-bold text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Gerar Código
                    </button>
                  </div>
                </form>

                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {creatorCodes.map((c) => (
                    <div
                      key={c.code}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e4ebf5] bg-white px-3.5 py-2.5 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tech font-bold text-[#0b3ba8]">{c.code}</span>
                          <span className="rounded bg-[#f4f8fd] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#334155]">
                            {c.target.replace("_", " ")} · {c.durationDays}d
                          </span>
                          {!c.active && (
                            <span className="text-[10px] font-bold text-red-600">Revogado</span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#5b6d87]">
                          {c.note || "Sem observação"}
                          {c.redeemedAt
                            ? ` · Resgatado por ${c.redeemedByName || c.redeemedByEmail}`
                            : " · Disponível para uso"}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(c.code);
                            setCopiedCode(c.code);
                            window.setTimeout(() => setCopiedCode(""), 1400);
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#dbe6f5] px-2.5 py-1 text-[11px] font-semibold"
                        >
                          {copiedCode === c.code ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          {copiedCode === c.code ? "Copiado" : "Copiar"}
                        </button>
                        {c.active && !c.redeemedAt && (
                          <button
                            type="button"
                            onClick={() => void handleRevokeCode(c.code)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-600"
                          >
                            <Trash2 className="h-3 w-3" /> Revogar
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {creatorCodes.length === 0 && (
                    <p className="text-center text-xs text-[#5b6d87]">
                      Nenhum código gerado ainda.
                    </p>
                  )}
                </div>
              </div>
            )}

            {creatorTab === "community" && (
              <div className="space-y-5">
                {/* Denúncias em aberto e resolvidas */}
                <div className="rounded-2xl border border-[#e4ebf5] bg-[#f8fbff] p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-rose-600" />
                      <h3 className="font-display text-sm font-extrabold text-[#081120]">
                        Denúncias da Plataforma ({moderationReports.length})
                      </h3>
                    </div>
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 font-mono-tech text-[10px] font-bold text-rose-700">
                      {moderationReports.filter((r) => r.status === "open").length} abertas
                    </span>
                  </div>
                  <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                    {moderationReports.map((rep) => (
                      <div
                        key={rep.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e4ebf5] bg-white px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-bold text-[#081120]">
                            [{rep.targetType.toUpperCase()}] {rep.reason}
                          </p>
                          <p className="text-[11px] text-[#5b6d87]">
                            Denunciado por {rep.reporterName} · Status:{" "}
                            <strong
                              className={
                                rep.status === "open"
                                  ? "text-rose-600"
                                  : rep.status === "resolved"
                                  ? "text-emerald-700"
                                  : "text-[#64748b]"
                              }
                            >
                              {rep.status === "open"
                                ? "Aberta"
                                : rep.status === "resolved"
                                ? "Resolvida"
                                : "Dispensada"}
                            </strong>
                          </p>
                        </div>
                        {rep.status === "open" && (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleResolveReport(rep.id, "resolved")}
                              className="cursor-pointer rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                            >
                              Resolver
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleResolveReport(rep.id, "dismissed")}
                              className="cursor-pointer rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1 text-[11px] font-bold text-[#475569] hover:bg-[#f8fafc]"
                            >
                              Dispensar
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                    {moderationReports.length === 0 && (
                      <p className="py-2 text-center text-xs text-[#5b6d87]">
                        Nenhuma denúncia registrada até o momento.
                      </p>
                    )}
                  </div>
                </div>

                {/* Resumo dos Grupos Digitais e Posts */}
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="rounded-2xl border border-[#e4ebf5] bg-white p-4">
                    <h3 className="mb-2.5 font-display text-sm font-extrabold text-[#081120]">
                      Publicações na Comunidade Digital ({creatorPosts.length})
                    </h3>
                    <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                      {creatorPosts.map((p) => (
                        <div
                          key={p.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e4ebf5] bg-[#f8fbff] px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="font-bold text-[#081120]">
                              {p.title}{" "}
                              {p.reports > 0 && (
                                <span className="ml-1 text-red-600">({p.reports} denúncias)</span>
                              )}
                            </p>
                            <p className="text-[11px] text-[#5b6d87]">
                              por {p.authorName} · {p.category}
                            </p>
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleAdminFeaturePost(p.id)}
                              className={`cursor-pointer rounded-lg border px-2.5 py-1 font-bold ${
                                p.featured
                                  ? "border-amber-400 bg-amber-50 text-amber-700"
                                  : "border-[#dbe6f5] bg-white"
                              }`}
                            >
                              {p.featured ? "★ Destaque" : "Destacar"}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleAdminDeletePost(p.id)}
                              className="cursor-pointer rounded-lg border border-red-200 bg-white px-2.5 py-1 font-bold text-red-600"
                            >
                              Remover
                            </button>
                          </div>
                        </div>
                      ))}
                      {creatorPosts.length === 0 && (
                        <p className="py-4 text-center text-xs text-[#5b6d87]">
                          Nenhuma publicação na Comunidade Digital ainda.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="rounded-2xl border border-[#e4ebf5] bg-white p-4">
                      <h3 className="mb-2 font-display text-sm font-extrabold text-[#081120]">
                        Comunidades Ativas ({digitalGroups.length})
                      </h3>
                      <div className="max-h-32 space-y-1.5 overflow-y-auto pr-1 text-xs">
                        {digitalGroups.map((g) => (
                          <div
                            key={g.id}
                            className="flex items-center justify-between rounded-lg border border-[#e4ebf5] bg-[#f8fbff] px-3 py-1.5"
                          >
                            <span className="font-bold text-[#081120]">{g.name}</span>
                            <span className="text-[11px] text-[#5b6d87]">
                              {g.category} · {g.memberIds.length} membros
                            </span>
                          </div>
                        ))}
                        {digitalGroups.length === 0 && (
                          <p className="text-[11px] text-[#5b6d87]">Nenhum grupo criado ainda.</p>
                        )}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#e4ebf5] bg-white p-4">
                      <h3 className="mb-2 font-display text-sm font-extrabold text-[#081120]">
                        Auditoria de Moderação ({moderationLogs.length})
                      </h3>
                      <div className="max-h-32 space-y-1.5 overflow-y-auto pr-1 text-[11px]">
                        {moderationLogs.slice(0, 20).map((log) => (
                          <div
                            key={log.id}
                            className="rounded-lg bg-[#f8fbff] px-2.5 py-1.5 text-[#334155]"
                          >
                            <strong className="text-[#0b3ba8]">{log.actorName}</strong> · {log.action}:{" "}
                            {log.targetSummary}
                          </div>
                        ))}
                        {moderationLogs.length === 0 && (
                          <p className="text-[#5b6d87]">Nenhuma ação registrada recentemente.</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {creatorTab === "kb" && knowledgeBase && (
              <form onSubmit={handleSaveKnowledgeBase} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#bfd5f2] bg-[#f4f8fd] p-4">
                  <div>
                    <h3 className="font-display text-sm font-extrabold text-[#081120]">
                      Base de Conhecimento Comercial — Duas Marcas Independentes
                    </h3>
                    <p className="text-[11px] text-[#52627a]">
                      {knowledgeBase.lastSyncedSource
                        ? `Última sincronização: ${knowledgeBase.lastSyncedSource}`
                        : "Dados comerciais alimentam diretamente a Central da I.A sem inventar preços."}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={kbSyncing}
                      onClick={() => void handleSyncKnowledgeBase()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#0b3ba8]/30 bg-white px-3.5 py-2 text-xs font-extrabold text-[#0b3ba8] hover:bg-[#dfeefd] disabled:opacity-60"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${kbSyncing ? "animate-spin" : ""}`} />
                      {kbSyncing ? "Sincronizando..." : "Sincronizar Sites Oficiais"}
                    </button>
                    <button
                      type="submit"
                      disabled={kbSaving}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#092f87] disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {kbSaving ? "Salvando..." : "Salvar Base Comercial"}
                    </button>
                  </div>
                </div>

                {kbFeedback && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800">
                    {kbFeedback}
                  </div>
                )}

                <div className="grid gap-4 lg:grid-cols-2">
                  {/* Card PH DIGITAL ARTES (Azul & Branco) */}
                  <div className="space-y-3 rounded-2xl border-2 border-[#0b3ba8]/30 bg-white p-4">
                    <div className="flex items-center justify-between border-b border-[#dbe6f5] pb-2.5">
                      <div>
                        <span className="rounded-md bg-[#0b3ba8] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                          PH DIGITAL ARTES
                        </span>
                        <p className="mt-1 text-[11px] font-semibold text-[#52627a]">
                          {knowledgeBase.phDigitalArtes.siteUrl} ·{" "}
                          {knowledgeBase.phDigitalArtes.services.length} serviços /{" "}
                          {knowledgeBase.phDigitalArtes.combos.length} combos
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-[#334155]">Slogan Oficial</label>
                      <input
                        type="text"
                        value={knowledgeBase.phDigitalArtes.slogan}
                        onChange={(e) =>
                          setKnowledgeBase((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  phDigitalArtes: { ...prev.phDigitalArtes, slogan: e.target.value },
                                }
                              : prev,
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3 py-2 text-xs font-bold text-[#081120]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-bold text-[#334155]">WhatsApp Display</label>
                        <input
                          type="text"
                          value={knowledgeBase.whatsappDisplay}
                          onChange={(e) =>
                            setKnowledgeBase((prev) =>
                              prev ? { ...prev, whatsappDisplay: e.target.value } : prev,
                            )
                          }
                          className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3 py-2 font-mono-tech text-xs text-[#081120]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[#334155]">Número wa.me</label>
                        <input
                          type="text"
                          value={knowledgeBase.whatsappNumber}
                          onChange={(e) =>
                            setKnowledgeBase((prev) =>
                              prev ? { ...prev, whatsappNumber: e.target.value } : prev,
                            )
                          }
                          className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3 py-2 font-mono-tech text-xs text-[#081120]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-[#334155]">
                        Observações Comerciais (Digital-Only / Tabela Oficial)
                      </label>
                      <textarea
                        rows={3}
                        value={knowledgeBase.phDigitalArtes.notes}
                        onChange={(e) =>
                          setKnowledgeBase((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  phDigitalArtes: { ...prev.phDigitalArtes, notes: e.target.value },
                                }
                              : prev,
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3 py-2 text-xs text-[#081120]"
                      />
                    </div>
                  </div>

                  {/* Card PH PROMPT (Preto & Roxo) */}
                  <div className="space-y-3 rounded-2xl border-2 border-purple-500/40 bg-[#0b0714] p-4 text-white">
                    <div className="flex items-center justify-between border-b border-purple-500/30 pb-2.5">
                      <div>
                        <span className="rounded-md bg-purple-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                          PH PROMPT
                        </span>
                        <p className="mt-1 text-[11px] font-semibold text-purple-200">
                          {knowledgeBase.phPrompt.siteUrl} ·{" "}
                          {knowledgeBase.phPrompt.collections.length} coleções /{" "}
                          {knowledgeBase.phPrompt.combos.length} combos
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-purple-200">
                        Descrição Institucional PH PROMPT
                      </label>
                      <textarea
                        rows={4}
                        value={knowledgeBase.phPrompt.description}
                        onChange={(e) =>
                          setKnowledgeBase((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  phPrompt: { ...prev.phPrompt, description: e.target.value },
                                }
                              : prev,
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-purple-500/40 bg-[#150d26] px-3 py-2 text-xs text-white focus:border-purple-400 focus:outline-none"
                      />
                    </div>

                    <div className="rounded-xl border border-purple-500/30 bg-[#150d26] p-3 text-[11px] text-purple-100">
                      <p className="font-bold text-purple-300">Resumo do Catálogo Ativo:</p>
                      <p className="mt-1">
                        • {knowledgeBase.phPrompt.collections.length} coleções estruturadas (incluindo
                        Master #30 com 120 prompts — R$ 60,00)
                      </p>
                      <p>• {knowledgeBase.phPrompt.combos.length} combos oficiais (até Combo IA Completo R$ 69,90)</p>
                    </div>
                  </div>
                </div>
              </form>
            )}

            {creatorTab === "tools" && (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-2 rounded-2xl border border-[#e4ebf5] p-4">
                  <p className="text-xs font-bold text-[#081120]">
                    Controle de Disponibilidade dos Módulos
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(creatorTools).map(([key, enabled]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => void handleAdminToggleTool(key)}
                        className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold ${
                          enabled
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                            : "border-red-200 bg-red-50 text-red-700"
                        }`}
                      >
                        <span className="uppercase">{key.replace("_", " ")}</span>
                        <span>{enabled ? "ATIVO" : "PAUSADO"}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2 rounded-2xl border border-[#e4ebf5] p-4">
                  <p className="text-xs font-bold text-[#081120]">
                    Monitoramento & Logs de Erro ({creatorLogs.length})
                  </p>
                  <div className="max-h-48 space-y-1.5 overflow-y-auto text-[11px]">
                    {creatorLogs.map((l) => (
                      <div key={l.id} className="rounded-lg bg-[#f8fbff] p-2">
                        <span className="font-mono-tech font-bold text-red-600">{l.route}</span>:{" "}
                        {l.message}
                      </div>
                    ))}
                    {creatorLogs.length === 0 && (
                      <p className="text-[#5b6d87]">Nenhum erro recente registrado no servidor.</p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
