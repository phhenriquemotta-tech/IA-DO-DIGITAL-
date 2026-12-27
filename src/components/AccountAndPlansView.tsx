import { useEffect, useRef, useState } from "react";
import {
  Activity,
  Ban,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  ExternalLink,
  Image as ImageIcon,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Palette,
  Plus,
  Receipt,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Unlock,
  User,
  Users,
} from "lucide-react";
import type {
  ActivationCodeRecord,
  ActivationTarget,
  CommunityPost,
  CommunityPrivacySettings,
  CommunityProfile,
  SubscriptionPlanTier,
  UserAccountState,
} from "../types/studio";
import { safeFetchJson } from "../lib/api";
import { savePersistedProfile } from "../lib/persistentDb";
import { syncProfileToCloud } from "../lib/cloudSync";
import { CloudSyncButton } from "./CloudSyncButton";

interface AccountAndPlansViewProps {
  account: UserAccountState;
  onAccountUpdated: (next: UserAccountState) => void;
  onOpenEstudoDigital: () => void;
  onOpenCreatorArea?: () => void;
  onOpenCommunity?: () => void;
}

const PROFILE_COVER_SWATCHES = [
  "#0b3ba8",
  "#1e293b",
  "#0f766e",
  "#4338ca",
  "#7c3aed",
  "#be123c",
  "#0284c7",
  "#b45309",
];

const PROFILE_SKILL_SUGGESTIONS = [
  "Design IA",
  "Edição de Vídeos",
  "Criação de Sites",
  "Ebooks & Textos",
  "Social Media",
  "Branding",
  "Motion / Shorts",
  "Tráfego & Vendas",
];

function resizeProfileUpload(file: File, maxSize: number, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Falha ao ler arquivo."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Imagem inválida."));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result || ""));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

const PLAN_CARDS: Array<{
  id: SubscriptionPlanTier;
  name: string;
  price: string;
  period: string;
  badge?: string;
  features: string[];
}> = [
  {
    id: "gratuito",
    name: "Gratuito",
    price: "R$ 0,00",
    period: "para começar",
    features: [
      "Acesso à Central de IA e Chat Oficial",
      "Comunidade Digital, Grupos e perfil individual",
      "Biblioteca protegida e cofre Meus Projetos",
      "Módulos avançados contratados separadamente de forma avulsa",
    ],
  },
  {
    id: "plus",
    name: "Plus",
    price: "R$ 14,90",
    period: "/ mês",
    features: [
      "Central de IA sem limites de conversas e respostas aceleradas",
      "Exportação de documentos e briefings em PDF, HTML e Markdown",
      "Suporte e acompanhamento direto via WhatsApp",
      "Módulos de criação, sites e ferramentas com liberação avulsa",
    ],
  },
  {
    id: "premium",
    name: "Premium",
    price: "R$ 29,90",
    period: "/ mês",
    badge: "Mais escolhido",
    features: [
      "Central de IA Ultra com prompts executivos multi-IA",
      "Prioridade máxima de processamento de texto e dados",
      "Armazenamento ampliado de arquivos e rascunhos na nuvem",
      "Suporte VIP dedicado",
    ],
  },
  {
    id: "digital_pro",
    name: "Digital Pro",
    price: "R$ 49,90",
    period: "/ mês",
    features: [
      "Acesso empresarial VIP à plataforma e ecossistema de dados",
      "Prioridade exclusiva no atendimento PH Digital Artes",
      "Gestão de clientes e histórico comercial avançado",
      "Suporte 24/7 direto pelo WhatsApp",
    ],
  },
];

interface CreatorStats {
  totalUsers: number;
  activePaidUsers?: number;
  activeEstudoUsers: number;
  totalCodes: number;
  redeemedCodes: number;
  communityPosts?: number;
  reportedPosts?: number;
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

type CreatorTabId = "overview" | "users" | "codes" | "community" | "tools";

export function AccountAndPlansView({
  account,
  onAccountUpdated,
  onOpenEstudoDigital,
  onOpenCreatorArea,
  onOpenCommunity,
}: AccountAndPlansViewProps) {
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  // Profile personalization state (synced with CommunityProfile)
  const [editingProfile, setEditingProfile] = useState(false);
  const [profName, setProfName] = useState("");
  const [profHandle, setProfHandle] = useState("");
  const [profBio, setProfBio] = useState("");
  const [profRoleTag, setProfRoleTag] = useState("");
  const [profPinnedNote, setProfPinnedNote] = useState("");
  const [profLocation, setProfLocation] = useState("");
  const [profWebsiteUrl, setProfWebsiteUrl] = useState("");
  const [profInstagram, setProfInstagram] = useState("");
  const [profYoutube, setProfYoutube] = useState("");
  const [profWhatsapp, setProfWhatsapp] = useState("");
  const [profSkills, setProfSkills] = useState<string[]>([]);
  const [profSkillDraft, setProfSkillDraft] = useState("");
  const [profTheme, setProfTheme] = useState<"classic" | "ocean" | "dark_pro" | "sunset">("classic");
  const [profCoverHex, setProfCoverHex] = useState("#0b3ba8");
  const [profCoverImageUrl, setProfCoverImageUrl] = useState<string | undefined>(undefined);
  const [profAvatarUrl, setProfAvatarUrl] = useState<string | undefined>(undefined);
  const [profPrivacy, setProfPrivacy] = useState<CommunityPrivacySettings>({
    isPrivate: false,
    allowMessagesFrom: "everyone",
    allowComments: true,
    showActiveStatus: true,
  });
  const [profSaving, setProfSaving] = useState(false);
  const [profFeedback, setProfFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const loadedProfileKeyRef = useRef("");
  const profAvatarRef = useRef<HTMLInputElement | null>(null);
  const profCoverRef = useRef<HTMLInputElement | null>(null);

  const [codeInput, setCodeInput] = useState("");
  const [codeLoading, setCodeLoading] = useState(false);
  const [codeFeedback, setCodeFeedback] = useState("");

  // Secret I.A DO CRIADOR panel
  const [showCreatorGate, setShowCreatorGate] = useState(false);
  const [creatorTab, setCreatorTab] = useState<CreatorTabId>("overview");
  const [passkey, setPasskey] = useState("");
  const [creatorError, setCreatorError] = useState("");
  const [creatorLoading, setCreatorLoading] = useState(false);
  const [creatorCodes, setCreatorCodes] = useState<ActivationCodeRecord[]>([]);
  const [creatorUsers, setCreatorUsers] = useState<CreatorUserItem[]>([]);
  const [creatorPosts, setCreatorPosts] = useState<CommunityPost[]>([]);
  const [creatorLogs, setCreatorLogs] = useState<ServerErrorLogItem[]>([]);
  const [creatorTools, setCreatorTools] = useState<Record<string, boolean>>({});
  const [creatorStats, setCreatorStats] = useState<CreatorStats | null>(null);
  const [newCodeTarget, setNewCodeTarget] = useState<ActivationTarget>("estudo_digital");
  const [newCodeDays, setNewCodeDays] = useState(30);
  const [newCodeNote, setNewCodeNote] = useState("");
  const [copiedCode, setCopiedCode] = useState("");
  const [userPlanEdits, setUserPlanEdits] = useState<Record<string, { plan: SubscriptionPlanTier; planDays: number; estudoDays: string }>>({});

  const [profileTarget, setProfileTarget] = useState<"personal" | "official">("personal");

  const activePersonalProfile = account.personalProfile || (account.profile?.userId !== "official-ia-digital" ? account.profile : null) || null;
  const activeOfficialProfile = account.officialProfile || (account.profile?.userId === "official-ia-digital" ? account.profile : null) || null;
  const activeEditableProfile: CommunityProfile | null =
    profileTarget === "official" && activeOfficialProfile
      ? activeOfficialProfile
      : activePersonalProfile || activeOfficialProfile || account.profile || null;

  useEffect(() => {
    const p = activeEditableProfile;
    if (!p) return;
    const nextKey = `${p.userId}:${p.updatedAt || ""}`;
    if (editingProfile && loadedProfileKeyRef.current.startsWith(`${p.userId}:`)) {
      return;
    }
    if (loadedProfileKeyRef.current === nextKey) return;
    loadedProfileKeyRef.current = nextKey;
    setProfName(p.name || (p.userId !== "official-ia-digital" ? account.user?.name : "") || "");
    setProfHandle(p.handle || "");
    setProfBio(p.bio || "");
    setProfRoleTag(p.roleTag || "");
    setProfPinnedNote(p.pinnedNote || "");
    setProfLocation(p.location || "");
    setProfWebsiteUrl(p.websiteUrl || "");
    setProfInstagram(p.instagramHandle || "");
    setProfYoutube(p.youtubeUrl || "");
    setProfWhatsapp(p.whatsappNumber || "");
    setProfSkills(Array.isArray(p.skills) ? p.skills : []);
    setProfTheme(p.profileTheme || "classic");
    setProfCoverHex(p.coverHex || "#0b3ba8");
    setProfCoverImageUrl(p.coverImageUrl);
    setProfAvatarUrl(p.avatarUrl);
    setProfPrivacy(
      p.privacy || {
        isPrivate: false,
        allowMessagesFrom: "everyone",
        allowComments: true,
        showActiveStatus: true,
      },
    );
  }, [activeEditableProfile, account.user?.name, editingProfile]);

  const loadCreatorDashboard = async () => {
    if (!account.isCreator) return;
    try {
      const data = await safeFetchJson<{
        codes: ActivationCodeRecord[];
        users: CreatorUserItem[];
        communityPosts: CommunityPost[];
        errorLogs: ServerErrorLogItem[];
        toolSettings: Record<string, boolean>;
        stats: CreatorStats;
      }>("/api/creator/dashboard");
      setCreatorCodes(data.codes || []);
      setCreatorUsers(data.users || []);
      setCreatorPosts(data.communityPosts || []);
      setCreatorLogs(data.errorLogs || []);
      setCreatorTools(data.toolSettings || {});
      setCreatorStats(data.stats || null);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (account.isCreator) {
      void loadCreatorDashboard();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account.isCreator]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError("");
    try {
      const endpoint = authMode === "register" ? "/api/account/register" : "/api/account/login";
      const next = await safeFetchJson<UserAccountState>(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          authMode === "register"
            ? { name: name.trim(), email: email.trim(), password }
            : { email: email.trim(), password },
        ),
      });
      onAccountUpdated(next);
      setPassword("");
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Erro ao autenticar.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    const next = await safeFetchJson<UserAccountState>("/api/account/logout", { method: "POST" });
    onAccountUpdated(next);
  };

  const persistProfilePayload = async (overrides?: Partial<{ avatarUrl: string | null; coverImageUrl: string | null }>) => {
    const cleanName = profName.trim() || activeEditableProfile?.name || account.user?.name || "";
    if (cleanName.length < 2) {
      setProfFeedback({ type: "error", text: "Informe um nome com pelo menos 2 caracteres." });
      return;
    }
    const targetUserId =
      activeEditableProfile?.userId ||
      (profileTarget === "official" ? "official-ia-digital" : account.user?.id);
    setProfSaving(true);
    setProfFeedback(null);
    try {
      const res = await safeFetchJson<{ profile: CommunityProfile }>("/api/community/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId,
          name: cleanName,
          handle: profHandle.trim(),
          bio: profBio.trim(),
          roleTag: profRoleTag.trim(),
          pinnedNote: profPinnedNote.trim(),
          location: profLocation.trim(),
          websiteUrl: profWebsiteUrl.trim(),
          instagramHandle: profInstagram.trim(),
          youtubeUrl: profYoutube.trim(),
          whatsappNumber: profWhatsapp.trim(),
          skills: profSkills,
          profileTheme: profTheme,
          coverHex: profCoverHex,
          coverImageUrl: overrides && "coverImageUrl" in overrides ? overrides.coverImageUrl : profCoverImageUrl ?? null,
          avatarUrl: overrides && "avatarUrl" in overrides ? overrides.avatarUrl : profAvatarUrl ?? null,
          privacy: profPrivacy,
        }),
      });
      loadedProfileKeyRef.current = `${res.profile.userId}:${res.profile.updatedAt || ""}`;
      void savePersistedProfile(res.profile);
      void syncProfileToCloud(res.profile).catch(() => undefined);
      const isSavedOfficial = res.profile.userId === "official-ia-digital";
      onAccountUpdated({
        ...account,
        user:
          account.user && res.profile.userId === account.user.id
            ? { ...account.user, name: res.profile.name }
            : account.user,
        profile: account.profile?.userId === res.profile.userId ? res.profile : account.profile,
        personalProfile: isSavedOfficial ? account.personalProfile : res.profile,
        officialProfile: isSavedOfficial ? res.profile : account.officialProfile,
      });
      setProfFeedback({
        type: "ok",
        text: isSavedOfficial
          ? "Perfil Oficial salvo com sucesso!"
          : "Seu perfil pessoal foi salvo com sucesso!",
      });
      setEditingProfile(false);
    } catch (err) {
      setProfFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Não foi possível salvar o perfil.",
      });
    } finally {
      setProfSaving(false);
    }
  };

  const handleUploadProfileAvatar = async (e: React.ChangeEvent<HTMLInputElement>, saveImmediately = false) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await resizeProfileUpload(file, 440, 0.85);
      setProfAvatarUrl(dataUrl);
      if (saveImmediately) {
        await persistProfilePayload({ avatarUrl: dataUrl });
      }
    } catch {
      setProfFeedback({ type: "error", text: "Não foi possível processar a foto de perfil." });
    }
  };

  const handleUploadProfileCover = async (e: React.ChangeEvent<HTMLInputElement>, saveImmediately = false) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await resizeProfileUpload(file, 1200, 0.82);
      setProfCoverImageUrl(dataUrl);
      if (saveImmediately) {
        await persistProfilePayload({ coverImageUrl: dataUrl });
      }
    } catch {
      setProfFeedback({ type: "error", text: "Não foi possível processar a imagem de capa." });
    }
  };

  const handleToggleSkill = (skill: string) => {
    const clean = skill.trim().slice(0, 28);
    if (!clean) return;
    setProfSkills((prev) =>
      prev.includes(clean) ? prev.filter((s) => s !== clean) : prev.length < 6 ? [...prev, clean] : prev,
    );
  };

  const handleRedeemCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setCodeLoading(true);
    setCodeFeedback("");
    try {
      const res = await safeFetchJson<{ message: string; account: UserAccountState }>("/api/codes/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: codeInput.trim() }),
      });
      if (res.account) onAccountUpdated(res.account);
      setCodeFeedback(res.message || "Código ativado com sucesso!");
      setCodeInput("");
    } catch (err) {
      setCodeFeedback(err instanceof Error ? err.message : "Não foi possível validar o código.");
    } finally {
      setCodeLoading(false);
    }
  };

  const handleUnlockCreator = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatorLoading(true);
    setCreatorError("");
    try {
      const next = await safeFetchJson<UserAccountState>("/api/creator/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
    const next = await safeFetchJson<UserAccountState>("/api/creator/lock", { method: "POST" });
    onAccountUpdated(next);
  };

  const handleGenerateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatorLoading(true);
    try {
      await safeFetchJson("/api/creator/codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
    await safeFetchJson(`/api/creator/codes/${encodeURIComponent(code)}`, { method: "DELETE" });
    await loadCreatorDashboard();
  };

  const handleAdminUpdateUserPlan = async (u: CreatorUserItem) => {
    const draft = userPlanEdits[u.id] || { plan: u.plan, planDays: 30, estudoDays: "" };
    await safeFetchJson(`/api/creator/users/${u.id}/plan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
      headers: { "Content-Type": "application/json" },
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

  const whatsappEstudoUrl = `https://wa.me/5521986377749?text=${encodeURIComponent(
    `Olá! Quero assinar o ESTUDO DIGITAL (R$ 19,90/mês) na plataforma A I.A DO DIGITAL.${
      account.user?.email ? ` Meu e-mail: ${account.user.email}` : ""
    }`,
  )}`;

  return (
    <div className="space-y-8">
      {/* Personal Profile Card + Complete Editor (authenticated user or unlocked Creator) */}
      {(account.authenticated || (account.isCreator && activeEditableProfile)) && (() => {
        const isDarkPro = profTheme === "dark_pro";
        const isEditingOfficial = activeEditableProfile?.userId === "official-ia-digital";
        return (
        <div className="space-y-3">
          {account.isCreator && activePersonalProfile && activeOfficialProfile && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#dbe6f5] bg-white p-2 shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  setProfileTarget("personal");
                  setProfFeedback(null);
                  setEditingProfile(false);
                  loadedProfileKeyRef.current = "";
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition-colors ${
                  !isEditingOfficial
                    ? "bg-[#0b3ba8] text-white"
                    : "bg-[#f4f8fd] text-[#081120] hover:bg-[#dfeefd]"
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Meu Perfil Pessoal ({activePersonalProfile.name})
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileTarget("official");
                  setProfFeedback(null);
                  setEditingProfile(false);
                  loadedProfileKeyRef.current = "";
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition-colors ${
                  isEditingOfficial
                    ? "bg-[#081120] text-amber-300"
                    : "bg-[#f4f8fd] text-[#081120] hover:bg-[#dfeefd]"
                }`}
              >
                <Crown className="h-3.5 w-3.5" />
                Perfil Oficial (@{activeOfficialProfile.handle})
              </button>
            </div>
          )}
        <div
          className={`overflow-hidden rounded-3xl border shadow-xs ${
            isDarkPro
              ? "border-slate-800 bg-[#081120] text-white"
              : profTheme === "ocean"
              ? "border-[#cfe2fb] bg-[#f4f9ff] text-[#081120]"
              : profTheme === "sunset"
              ? "border-amber-200 bg-gradient-to-br from-white via-amber-50/40 to-rose-50/40 text-[#081120]"
              : "border-[#e4ebf5] bg-white text-[#081120]"
          }`}
        >
          {/* Cover Banner with Quick Cover Upload */}
          <div
            className="relative z-0 h-28 w-full overflow-hidden sm:h-36"
            style={{
              background: profCoverImageUrl
                ? undefined
                : `linear-gradient(125deg, ${profCoverHex}, #1e3a8a)`,
            }}
          >
            {profCoverImageUrl && (
              <img src={profCoverImageUrl} alt="Capa do perfil" className="h-full w-full object-cover" />
            )}
            <input
              ref={profCoverRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleUploadProfileCover(e, !editingProfile)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => profCoverRef.current?.click()}
              disabled={profSaving}
              className="absolute right-3 top-3 z-10 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-950/65 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-xs hover:bg-slate-950/85"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              {profCoverImageUrl ? "Trocar Capa" : "Colocar Foto de Capa"}
            </button>
          </div>

          <div className="relative z-10 px-5 pb-6 sm:px-7">
            {/* Row 1: Only Avatar overlaps cover edge; buttons stay below */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div
                className={`relative z-10 -mt-12 shrink-0 rounded-full p-1.5 shadow-md sm:-mt-14 ${
                  isDarkPro ? "bg-[#081120]" : "bg-white"
                }`}
              >
                {profAvatarUrl ? (
                  <img
                    src={profAvatarUrl}
                    alt={profName || account.user?.name || "Perfil"}
                    className="h-20 w-20 rounded-full border border-[#dbe6f5] object-cover sm:h-24 sm:w-24"
                  />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[#0b3ba8] to-[#2563eb] font-display text-2xl font-extrabold text-white sm:h-24 sm:w-24">
                    {(profName || account.user?.name || "U").trim().charAt(0).toUpperCase()}
                  </div>
                )}
                <input
                  ref={profAvatarRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleUploadProfileAvatar(e, !editingProfile)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => profAvatarRef.current?.click()}
                  disabled={profSaving}
                  title="Alterar foto de perfil"
                  className="absolute bottom-1 right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#0b3ba8] text-white shadow-md hover:bg-[#092f87]"
                >
                  <Camera className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProfile((v) => !v)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white hover:bg-[#092f87]"
                >
                  <Palette className="h-3.5 w-3.5" />
                  {editingProfile ? "Fechar Edição" : "Editar Perfil, Foto & Bio"}
                </button>
                {onOpenCommunity && (
                  <button
                    type="button"
                    onClick={onOpenCommunity}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-4 py-2 text-xs font-bold ${
                      isDarkPro
                        ? "border-slate-700 bg-slate-900 text-sky-300 hover:bg-slate-800"
                        : "border-[#dbe6f5] bg-white text-[#0b3ba8] hover:bg-[#f4f8fd]"
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    Abrir Comunidade & DigiChat
                  </button>
                )}
              </div>
            </div>

            {/* Row 2: Name, @handle, and badge cleanly below cover */}
            <div className="mt-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-extrabold sm:text-2xl">
                  {profName || account.user?.name}
                </h2>
                {profRoleTag && (
                  <span
                    className={`rounded-lg px-2.5 py-0.5 font-mono-tech text-[10px] font-bold ${
                      isDarkPro
                        ? "bg-sky-950 text-sky-300 ring-1 ring-sky-800"
                        : "bg-[#dfeefd] text-[#0b3ba8]"
                    }`}
                  >
                    {profRoleTag}
                  </span>
                )}
                {isEditingOfficial && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-0.5 font-mono-tech text-[10px] font-extrabold text-amber-800">
                    <Crown className="h-3 w-3" /> OFICIAL
                  </span>
                )}
              </div>
              <p className={`mt-0.5 text-xs font-semibold ${isDarkPro ? "text-slate-300" : "text-[#5b6d87]"}`}>
                @{profHandle || "criador"}
                {!isEditingOfficial && account.user?.email ? ` · ${account.user.email}` : ""}
              </p>
            </div>

            {profBio && (
              <p className={`mt-3.5 max-w-2xl whitespace-pre-line text-sm leading-relaxed ${isDarkPro ? "text-slate-200" : "text-[#334155]"}`}>
                {profBio}
              </p>
            )}

            {profSkills.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {profSkills.map((sk) => (
                  <span
                    key={sk}
                    className={`rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                      isDarkPro
                        ? "border border-slate-700 bg-slate-900 text-sky-300"
                        : "border border-[#dbe6f5] bg-[#f4f8fd] text-[#0b3ba8]"
                    }`}
                  >
                    #{sk}
                  </span>
                ))}
              </div>
            )}

            {(profLocation || profWebsiteUrl || profInstagram || profWhatsapp || profPinnedNote) && (
              <div className={`mt-3 flex flex-wrap items-center gap-3 text-xs font-semibold ${isDarkPro ? "text-slate-300" : "text-[#52627a]"}`}>
                {profLocation && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className={`h-3.5 w-3.5 ${isDarkPro ? "text-sky-400" : "text-[#0b3ba8]"}`} />
                    {profLocation}
                  </span>
                )}
                {profInstagram && (
                  <span className={`inline-flex items-center gap-1 ${isDarkPro ? "text-sky-400" : "text-[#0b3ba8]"}`}>
                    Instagram @{profInstagram.replace(/^@+/, "")}
                  </span>
                )}
                {profWebsiteUrl && (
                  <span className={`inline-flex items-center gap-1 ${isDarkPro ? "text-sky-400" : "text-[#0b3ba8]"}`}>
                    <ExternalLink className="h-3.5 w-3.5" />
                    {profWebsiteUrl}
                  </span>
                )}
                {profPinnedNote && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-[11px] font-bold ${
                      isDarkPro ? "bg-slate-900 text-sky-300 ring-1 ring-slate-700" : "bg-[#dfeefd] text-[#0b3ba8]"
                    }`}
                  >
                    <Sparkles className="h-3 w-3" /> {profPinnedNote}
                  </span>
                )}
              </div>
            )}

            {profFeedback && (
              <div
                className={`mt-4 rounded-2xl border px-4 py-2.5 text-xs font-bold ${
                  profFeedback.type === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {profFeedback.text}
              </div>
            )}

            {editingProfile && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void persistProfilePayload();
                }}
                className="mt-5 space-y-5 rounded-3xl border border-[#dbe6f5] bg-white p-5 text-[#081120]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4ebf5] pb-3">
                  <div>
                    <h3 className="font-display text-base font-extrabold">
                      Personalizar Meu Perfil Completo
                    </h3>
                    <p className="text-xs text-[#5b6d87]">
                      Suas alterações são salvas e aplicadas aqui, no topo do site e na Comunidade Digital.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CloudSyncButton
                      compact
                      onConnected={() => {
                        if (activeEditableProfile) {
                          void syncProfileToCloud(activeEditableProfile).catch(() => undefined);
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => profAvatarRef.current?.click()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#dfeefd] px-3 py-1.5 text-xs font-bold text-[#0b3ba8]"
                    >
                      <Camera className="h-3.5 w-3.5" /> Foto de Perfil
                    </button>
                    {profAvatarUrl && (
                      <button
                        type="button"
                        onClick={() => setProfAvatarUrl(undefined)}
                        className="cursor-pointer rounded-xl border border-[#dbe6f5] px-2.5 py-1.5 text-xs font-bold text-red-600"
                      >
                        Remover Foto
                      </button>
                    )}
                    {profCoverImageUrl && (
                      <button
                        type="button"
                        onClick={() => setProfCoverImageUrl(undefined)}
                        className="cursor-pointer rounded-xl border border-[#dbe6f5] px-2.5 py-1.5 text-xs font-bold text-red-600"
                      >
                        Remover Capa
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="text-xs font-bold text-[#334155]">Nome exibido</label>
                    <input
                      type="text"
                      value={profName}
                      onChange={(e) => setProfName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#334155]">@Usuário</label>
                    <input
                      type="text"
                      value={profHandle}
                      onChange={(e) => setProfHandle(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#334155]">Especialidade / Cargo</label>
                    <input
                      type="text"
                      maxLength={40}
                      value={profRoleTag}
                      onChange={(e) => setProfRoleTag(e.target.value)}
                      placeholder="Ex.: Designer IA, Criador Digital..."
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#334155]">Bio de Perfil</label>
                    <span className="font-mono-tech text-[10px] font-bold text-[#5b6d87]">
                      {profBio.length} / 220
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    maxLength={220}
                    value={profBio}
                    onChange={(e) => setProfBio(e.target.value)}
                    placeholder="Escreva uma bio apresentando você, seu trabalho ou seus serviços..."
                    className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-bold text-[#334155]">Nota / Frase em Destaque</label>
                    <input
                      type="text"
                      maxLength={120}
                      value={profPinnedNote}
                      onChange={(e) => setProfPinnedNote(e.target.value)}
                      placeholder="Ex.: Orçamentos abertos via WhatsApp!"
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#334155]">Cidade / Localização</label>
                    <input
                      type="text"
                      maxLength={60}
                      value={profLocation}
                      onChange={(e) => setProfLocation(e.target.value)}
                      placeholder="Ex.: Rio de Janeiro, RJ"
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <div>
                    <label className="text-xs font-bold text-[#334155]">Site / Portfólio</label>
                    <input
                      type="text"
                      maxLength={160}
                      value={profWebsiteUrl}
                      onChange={(e) => setProfWebsiteUrl(e.target.value)}
                      placeholder="https://seusite.com"
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#334155]">Instagram (@)</label>
                    <input
                      type="text"
                      maxLength={40}
                      value={profInstagram}
                      onChange={(e) => setProfInstagram(e.target.value)}
                      placeholder="@seuperfil"
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#334155]">YouTube / Canal</label>
                    <input
                      type="text"
                      maxLength={160}
                      value={profYoutube}
                      onChange={(e) => setProfYoutube(e.target.value)}
                      placeholder="https://youtube.com/@..."
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#334155]">WhatsApp Contato</label>
                    <input
                      type="text"
                      maxLength={32}
                      value={profWhatsapp}
                      onChange={(e) => setProfWhatsapp(e.target.value)}
                      placeholder="+55 21 99999-9999"
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                {/* Habilidades / Selos */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-[#334155]">
                    Selos & Habilidades ({profSkills.length}/6)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {PROFILE_SKILL_SUGGESTIONS.map((s) => {
                      const active = profSkills.includes(s);
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => handleToggleSkill(s)}
                          className={`cursor-pointer rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                            active
                              ? "bg-[#0b3ba8] text-white"
                              : "border border-[#dbe6f5] bg-[#f8fbff] text-[#0b3ba8]"
                          }`}
                        >
                          {active ? "✓ " : "+ "}
                          {s}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={profSkillDraft}
                      onChange={(e) => setProfSkillDraft(e.target.value)}
                      placeholder="Adicionar tag personalizada..."
                      className="flex-1 rounded-xl border border-[#dbe6f5] px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        handleToggleSkill(profSkillDraft);
                        setProfSkillDraft("");
                      }}
                      className="cursor-pointer rounded-xl bg-[#dfeefd] px-3 py-1.5 text-xs font-bold text-[#0b3ba8]"
                    >
                      Adicionar
                    </button>
                  </div>
                </div>

                {/* Tema Visual do Perfil & Cor da Capa */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-bold text-[#334155]">Tema Visual do Perfil</label>
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                      {[
                        { id: "classic" as const, label: "Clássico Claro" },
                        { id: "ocean" as const, label: "Azul Digital" },
                        { id: "dark_pro" as const, label: "Dark Pro" },
                        { id: "sunset" as const, label: "Gradiente Quente" },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setProfTheme(t.id)}
                          className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold ${
                            profTheme === t.id
                              ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                              : "border-[#dbe6f5] bg-white text-[#475569]"
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#334155]">Cor da Capa (quando sem foto)</label>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {PROFILE_COVER_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setProfCoverHex(hex)}
                          style={{ backgroundColor: hex }}
                          className={`h-7 w-7 cursor-pointer rounded-full border-2 ${
                            profCoverHex === hex ? "scale-110 border-[#081120]" : "border-white"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Privacidade */}
                <div className="grid gap-3 rounded-2xl border border-[#dbe6f5] bg-[#f4f8fd] p-3.5 sm:grid-cols-2">
                  <div className="space-y-2 text-xs">
                    <p className="flex items-center gap-1.5 font-bold text-[#081120]">
                      <Shield className="h-3.5 w-3.5 text-[#0b3ba8]" /> Privacidade do Perfil
                    </p>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={profPrivacy.isPrivate}
                        onChange={(e) => setProfPrivacy((p) => ({ ...p, isPrivate: e.target.checked }))}
                        className="accent-[#0b3ba8]"
                      />
                      Conta Privada (apenas seguidores veem posts)
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={profPrivacy.showActiveStatus}
                        onChange={(e) => setProfPrivacy((p) => ({ ...p, showActiveStatus: e.target.checked }))}
                        className="accent-[#0b3ba8]"
                      />
                      Mostrar indicador Online no DigiChat
                    </label>
                  </div>
                  <div className="space-y-2 text-xs">
                    <label className="block font-bold text-[#081120]">Quem pode enviar no DigiChat</label>
                    <select
                      value={profPrivacy.allowMessagesFrom}
                      onChange={(e) =>
                        setProfPrivacy((p) => ({
                          ...p,
                          allowMessagesFrom: e.target.value as "everyone" | "followers" | "nobody",
                        }))
                      }
                      className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-semibold"
                    >
                      <option value="everyone">Qualquer pessoa da Comunidade</option>
                      <option value="followers">Apenas seguidores</option>
                      <option value="nobody">Ninguém</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingProfile(false)}
                    className="cursor-pointer rounded-xl border border-[#dbe6f5] px-4 py-2 text-xs font-bold text-[#52627a]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={profSaving}
                    className="cursor-pointer rounded-xl bg-[#0b3ba8] px-5 py-2 text-xs font-extrabold text-white disabled:opacity-60"
                  >
                    {profSaving ? "Salvando..." : "Salvar Meu Perfil"}
                  </button>
                </div>
                {profFeedback && (
                  <div
                    className={`rounded-2xl border px-4 py-2.5 text-xs font-bold ${
                      profFeedback.type === "ok"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-red-200 bg-red-50 text-red-700"
                    }`}
                  >
                    {profFeedback.text}
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
        </div>
        );
      })()}

      {/* User Account & Code Activation Header */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-3xl border border-[#e4ebf5] bg-white p-6 shadow-xs lg:col-span-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#dfeefd] text-[#0b3ba8]">
                <User className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#081120]">
                  {account.authenticated ? account.user?.name : "Sua Conta Individual"}
                </h2>
                <p className="text-xs text-[#5b6d87]">
                  {account.authenticated
                    ? account.user?.email
                    : "Entre ou crie sua conta para isolar sua Biblioteca e seus Projetos."}
                </p>
              </div>
            </div>
            {account.authenticated && (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#dbe6f5] px-3 py-1.5 text-xs font-bold text-[#334155] hover:bg-[#f4f8fd]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sair
              </button>
            )}
          </div>

          {account.authenticated ? (
            <div className="space-y-3 rounded-2xl border border-[#e4ebf5] bg-[#f8fbff] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#475569]">Plano Criação Digital</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tech text-xs font-bold uppercase text-[#0b3ba8]">
                    {account.plan.replace("_", " ")}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono-tech text-[10px] font-bold ${
                      account.planStatus === "ATIVO"
                        ? "bg-emerald-100 text-emerald-700"
                        : account.planStatus === "EXPIRADO" || account.planStatus === "SUSPENSO"
                        ? "bg-red-100 text-red-700"
                        : "bg-[#dfeefd] text-[#0b3ba8]"
                    }`}
                  >
                    {account.planStatus || (account.plan === "gratuito" ? "GRATUITO" : "ATIVO")}
                  </span>
                </div>
              </div>

              {(account.user?.planActivatedAt || account.user?.planExpiresAt) && (
                <div className="flex flex-wrap justify-between gap-2 text-[11px] text-[#5b6d87]">
                  {account.user?.planActivatedAt && (
                    <span>Ativado em: {new Date(account.user.planActivatedAt).toLocaleDateString("pt-BR")}</span>
                  )}
                  {account.user?.planExpiresAt && (
                    <span>Válido até: {new Date(account.user.planExpiresAt).toLocaleDateString("pt-BR")}</span>
                  )}
                </div>
              )}

              <div className="space-y-2 border-t border-[#e4ebf5] pt-3">
                <p className="text-xs font-bold text-[#081120]">Módulos Independentes (Fora dos Planos):</p>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#475569]">Estudo Digital (R$ 19,90)</span>
                  <span className={account.estudoDigitalActive ? "font-bold text-emerald-700" : "text-[#5b6d87]"}>
                    {account.estudoDigitalActive ? "Ativo" : "Inativo"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#475569]">Criação Digital (R$ 27,90)</span>
                  <span className={account.estudioCriacaoActive ? "font-bold text-emerald-700" : "text-[#5b6d87]"}>
                    {account.estudioCriacaoActive ? "Ativo" : "Inativo"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#475569]">Central de Ferramentas (R$ 19,90)</span>
                  <span className={account.centralFerramentasActive ? "font-bold text-emerald-700" : "text-[#5b6d87]"}>
                    {account.centralFerramentasActive ? "Ativo" : "Inativo"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#475569]">Criação de Sites (R$ 34,90)</span>
                  <span className={account.criacaoSitesActive ? "font-bold text-emerald-700" : "text-[#5b6d87]"}>
                    {account.criacaoSitesActive ? "Ativo" : "Inativo"}
                  </span>
                </div>
              </div>

              {account.usage && (
                <div className="grid grid-cols-3 gap-2 border-t border-[#e4ebf5] pt-3">
                  {[
                    { label: "Imagens/mês", used: account.usage.used.images, limit: account.usage.limits.images },
                    { label: "Vídeos/mês", used: account.usage.used.videos, limit: account.usage.limits.videos },
                    { label: "Ebooks/mês", used: account.usage.used.ebooks, limit: account.usage.limits.ebooks },
                  ].map((q) => (
                    <div key={q.label} className="rounded-xl bg-white p-2 text-center border border-[#e4ebf5]">
                      <p className="text-[10px] font-semibold text-[#5b6d87]">{q.label}</p>
                      <p className="mt-0.5 font-mono-tech text-xs font-bold text-[#081120]">
                        {q.limit < 0 ? `${q.used} / Ilim.` : `${q.used} / ${q.limit}`}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {account.estudoDigitalActive && (
                <button
                  type="button"
                  onClick={onOpenEstudoDigital}
                  className="mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white"
                >
                  Abrir ESTUDO DIGITAL agora
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-3">
              <div className="inline-flex rounded-xl bg-[#f4f8fd] p-1">
                <button
                  type="button"
                  onClick={() => setAuthMode("login")}
                  className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold ${
                    authMode === "login" ? "bg-[#0b3ba8] text-white" : "text-[#475569]"
                  }`}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode("register")}
                  className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold ${
                    authMode === "register" ? "bg-[#0b3ba8] text-white" : "text-[#475569]"
                  }`}
                >
                  Criar Conta Gratuita
                </button>
              </div>

              {authMode === "register" && (
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Seu nome completo"
                  className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3.5 py-2.5 text-sm text-[#081120] placeholder:text-[#7c8da6]"
                />
              )}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Seu e-mail"
                className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3.5 py-2.5 text-sm text-[#081120] placeholder:text-[#7c8da6]"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Senha (mín. 6 caracteres)"
                className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3.5 py-2.5 text-sm text-[#081120] placeholder:text-[#7c8da6]"
              />

              {authError && <p className="text-xs font-semibold text-red-600">{authError}</p>}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full cursor-pointer rounded-2xl bg-[#0b3ba8] py-3 text-xs font-bold uppercase tracking-wide text-white hover:bg-[#092f87] disabled:opacity-60"
              >
                {authLoading ? "Processando..." : authMode === "register" ? "Criar Conta Individual" : "Entrar na Conta"}
              </button>
            </form>
          )}
        </div>

        {/* Code Activation Panel */}
        <div className="space-y-4 rounded-3xl border border-[#e4ebf5] bg-white p-6 shadow-xs lg:col-span-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#dfeefd] text-[#0b3ba8]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#081120]">
                Resgatar Código de Ativação
              </h2>
              <p className="text-xs text-[#5b6d87]">
                Libere instantaneamente o ESTUDO DIGITAL ou planos Plus / Premium / Digital Pro.
              </p>
            </div>
          </div>

          <form onSubmit={handleRedeemCode} className="space-y-3">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="EX.: PH-ESTUDO-123456"
              className="w-full rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] px-4 py-3 font-mono-tech text-sm font-bold text-[#081120] focus:border-[#0b3ba8] focus:outline-none"
            />
            <button
              type="submit"
              disabled={codeLoading || !codeInput.trim()}
              className="w-full cursor-pointer rounded-2xl bg-[#0b3ba8] py-3 text-xs font-bold uppercase tracking-wide text-white hover:bg-[#092f87] disabled:opacity-50"
            >
              {codeLoading ? "Validando..." : "Ativar Código"}
            </button>
          </form>

          {codeFeedback && (
            <p className="rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3.5 py-2.5 text-xs font-semibold text-[#0b3ba8]">
              {codeFeedback}
            </p>
          )}

          {account.authenticated && (
            <div className="border-t border-[#e4ebf5] pt-3">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#081120]">
                <Receipt className="h-3.5 w-3.5 text-[#0b3ba8]" />
                Histórico de Pagamentos & Ativações
              </p>
              {account.paymentHistory && account.paymentHistory.length > 0 ? (
                <div className="mt-2 max-h-36 space-y-1.5 overflow-y-auto pr-1">
                  {account.paymentHistory.map((h) => (
                    <div key={h.id} className="flex items-center justify-between rounded-xl bg-[#f8fbff] px-3 py-2 text-[11px]">
                      <div>
                        <span className="font-bold text-[#081120]">{String(h.target).replace("_", " ").toUpperCase()}</span>
                        <span className="ml-2 text-[#5b6d87]">{h.method}</span>
                      </div>
                      <div className="text-right font-mono-tech">
                        <span className="font-bold text-emerald-700">{h.amountLabel}</span>
                        <span className="ml-2 text-[#5b6d87]">{new Date(h.date).toLocaleDateString("pt-BR")}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-1.5 text-[11px] text-[#5b6d87]">
                  Nenhuma assinatura paga registrada ainda. Seus arquivos da Biblioteca permanecem salvos independentemente do plano.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 4 Standalone Paid Modules by Complexity (Outside Plans) */}
      <div className="space-y-4">
        <div>
          <span className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#0b3ba8]">
            MÓDULOS PAGOS INDIVIDUALMENTE FORA DOS PLANOS
          </span>
          <h2 className="font-display text-2xl font-extrabold text-[#081120]">
            Contrate por Módulo & Complexidade
          </h2>
          <p className="text-xs text-[#5b6d87]">
            Cada suíte principal pode ser adquirida separadamente com ativação imediata e preço calculado conforme a complexidade técnica e capacidade neural.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              id: "estudo_digital",
              name: "Estudo Digital",
              price: "R$ 19,90",
              complexity: "Complexidade Média",
              desc: "Estúdio de fotografia com camadas, filtros, retoque e estúdio de vídeo multicamada com legendas 4K.",
              active: account.estudoDigitalActive,
              waUrl: `https://wa.me/5521986377749?text=${encodeURIComponent("Olá! Quero contratar o Estudo Digital (R$ 19,90/mês).")}`,
            },
            {
              id: "estudio_criacao",
              name: "Criação Digital (IA)",
              price: "R$ 27,90",
              complexity: "Complexidade Alta",
              desc: "21 estúdios neurais de IA para ebooks PDF, vídeos de 1h, músicas com 12 vozes, artes e prompts multi-IA.",
              active: Boolean(account.estudioCriacaoActive),
              waUrl: `https://wa.me/5521986377749?text=${encodeURIComponent("Olá! Quero contratar o módulo Criação Digital - Estúdios de IA (R$ 27,90/mês).")}`,
            },
            {
              id: "central_ferramentas",
              name: "Central de Ferramentas",
              price: "R$ 19,90",
              complexity: "Complexidade Média/Alta",
              desc: "20+ utilitários avançados: legendas SRT, áudio estúdio, removedor de fundo, kit de marca e OCR.",
              active: Boolean(account.centralFerramentasActive),
              waUrl: `https://wa.me/5521986377749?text=${encodeURIComponent("Olá! Quero contratar o módulo Central de Ferramentas Pro (R$ 19,90/mês).")}`,
            },
            {
              id: "criacao_sites",
              name: "Criação de Sites",
              price: "R$ 34,90",
              complexity: "Complexidade Alta",
              desc: "Construtor visual interativo de landing pages e sites responsivos com IA e exportação de HTML/CSS.",
              active: Boolean(account.criacaoSitesActive),
              waUrl: `https://wa.me/5521986377749?text=${encodeURIComponent("Olá! Quero contratar o módulo Criação de Sites & Landing Pages (R$ 34,90/mês).")}`,
            },
          ].map((m) => (
            <div
              key={m.id}
              className={`flex flex-col justify-between rounded-3xl border p-6 bg-white shadow-xs ${
                m.active ? "border-emerald-600 ring-2 ring-emerald-500/20" : "border-[#e4ebf5]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-[#dfeefd] px-2 py-0.5 font-mono-tech text-[10px] font-bold text-[#0b3ba8]">
                    {m.complexity}
                  </span>
                  {m.active && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono-tech text-[10px] font-bold text-emerald-700">
                      ATIVO
                    </span>
                  )}
                </div>
                <h3 className="mt-3 font-display text-lg font-extrabold text-[#081120]">{m.name}</h3>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="font-display text-2xl font-extrabold text-[#0b3ba8]">{m.price}</span>
                  <span className="text-xs text-[#5b6d87]">/ mês</span>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#5b6d87]">{m.desc}</p>
              </div>

              <div className="mt-6 pt-3 border-t border-[#e4ebf5]">
                <a
                  href={m.waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#0b3ba8] py-3 text-xs font-bold uppercase tracking-wide text-white hover:bg-[#092f87]"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Contratar Avulso
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4 Creation Plans */}
      <div className="space-y-4">
        <h2 className="font-display text-xl font-extrabold text-[#081120]">
          Planos da Plataforma A I.A DO DIGITAL
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PLAN_CARDS.map((p) => {
            const isCurrent = account.plan === p.id;
            const waPlanUrl = `https://wa.me/5521986377749?text=${encodeURIComponent(
              `Olá! Tenho interesse no plano ${p.name} (${p.price} ${p.period}) da A I.A DO DIGITAL.`,
            )}`;
            return (
              <div
                key={p.id}
                className={`flex flex-col justify-between rounded-3xl border p-5 ${
                  isCurrent ? "border-[#0b3ba8] bg-[#f8fbff]" : "border-[#e4ebf5] bg-white"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-extrabold text-[#081120]">{p.name}</h3>
                    {isCurrent && (
                      <span className="font-mono-tech text-[10px] font-bold uppercase text-[#0b3ba8]">
                        Atual
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="font-display text-2xl font-extrabold text-[#081120]">{p.price}</span>
                    <span className="text-xs text-[#5b6d87]">{p.period}</span>
                  </div>
                  <ul className="mt-4 space-y-2 text-xs text-[#334155]">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b3ba8]" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {p.id !== "gratuito" && (
                  <a
                    href={waPlanUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#0b3ba8] bg-white py-2.5 text-xs font-bold text-[#0b3ba8] hover:bg-[#dfeefd]"
                  >
                    Solicitar Plano {p.name}
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Discrete Secret I.A DO CRIADOR Section */}
      <div className="rounded-3xl border border-[#e4ebf5] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowCreatorGate((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#475569] hover:text-[#081120]"
          >
            <Crown className="h-4 w-4 text-[#0b3ba8]" />
            <span>Área Reservada: I.A DO CRIADOR</span>
            {account.isCreator && (
              <span className="rounded-lg bg-[#dfeefd] px-2 py-0.5 font-mono-tech text-[10px] text-[#0b3ba8]">
                MODO CRIADOR ATIVO · SEM LIMITES
              </span>
            )}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenCreatorArea && (
              <button
                type="button"
                onClick={onOpenCreatorArea}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#092f87]"
              >
                <Crown className="h-3.5 w-3.5" />
                Abrir Página I.A DO CRIADOR
              </button>
            )}
            {account.isCreator && (
              <button
                type="button"
                onClick={() => void handleLockCreator()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#dbe6f5] px-3 py-1.5 text-xs font-semibold text-[#334155]"
              >
                <Lock className="h-3.5 w-3.5" />
                Bloquear Modo Criador
              </button>
            )}
          </div>
        </div>

        {(showCreatorGate || account.isCreator) && (
          <div className="mt-4 border-t border-[#e4ebf5] pt-4">
            {!account.isCreator ? (
              <form onSubmit={handleUnlockCreator} className="flex flex-wrap items-center gap-3">
                <input
                  type="password"
                  value={passkey}
                  onChange={(e) => setPasskey(e.target.value)}
                  placeholder={
                    account.creatorConfigured
                      ? "Digite a chave secreta da I.A DO CRIADOR"
                      : "Defina e destrave sua chave mestre (mín. 4 caracteres)"
                  }
                  className="min-w-[260px] flex-1 rounded-xl border border-[#dbe6f5] bg-white px-3.5 py-2 text-xs text-[#081120] placeholder:text-[#7c8da6]"
                />
                <button
                  type="submit"
                  disabled={creatorLoading || passkey.trim().length < 4}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  <Unlock className="h-3.5 w-3.5" />
                  Desbloquear I.A DO CRIADOR
                </button>
                {creatorError && <p className="w-full text-xs font-semibold text-red-600">{creatorError}</p>}
              </form>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#f8fbff] p-4">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="h-5 w-5 text-[#0b3ba8]" />
                    <div>
                      <p className="font-display text-sm font-extrabold text-[#081120]">
                        Painel do Criador — Acesso Irrestrito Ativo
                      </p>
                      <p className="text-xs text-[#5b6d87]">
                        Gestão completa de assinaturas, usuários, códigos de ativação, Comunidade Digital e ferramentas.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: "overview" as CreatorTabId, label: "Visão Geral", icon: Activity },
                      { id: "users" as CreatorTabId, label: "Usuários & Planos", icon: Users },
                      { id: "codes" as CreatorTabId, label: "Códigos", icon: KeyRound },
                      { id: "community" as CreatorTabId, label: "Moderação", icon: Star },
                      { id: "tools" as CreatorTabId, label: "Ferramentas & Logs", icon: Settings },
                    ].map((t) => {
                      const Icon = t.icon;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setCreatorTab(t.id)}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                            creatorTab === t.id ? "bg-[#0b3ba8] text-white" : "border border-[#dbe6f5] bg-white text-[#334155]"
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
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    {[
                      { label: "Total Usuários", val: creatorStats.totalUsers },
                      { label: "Planos Ativos", val: creatorStats.activePaidUsers ?? 0 },
                      { label: "Estudo Ativos", val: creatorStats.activeEstudoUsers },
                      { label: "Códigos Gerados", val: creatorStats.totalCodes },
                      { label: "Resgatados", val: creatorStats.redeemedCodes },
                      { label: "Posts / Denúncias", val: `${creatorStats.communityPosts ?? 0} / ${creatorStats.reportedPosts ?? 0}` },
                    ].map((st) => (
                      <div key={st.label} className="rounded-2xl border border-[#e4ebf5] bg-[#f8fbff] p-3.5">
                        <p className="text-[11px] font-semibold text-[#5b6d87]">{st.label}</p>
                        <p className="mt-1 font-mono-tech text-lg font-extrabold text-[#0b3ba8]">{st.val}</p>
                      </div>
                    ))}
                  </div>
                )}

                {creatorTab === "users" && (
                  <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                    {creatorUsers.map((u) => {
                      const edit = userPlanEdits[u.id] || { plan: u.plan, planDays: 30, estudoDays: "" };
                      return (
                        <div key={u.id} className="rounded-2xl border border-[#e4ebf5] bg-white p-3.5 text-xs text-[#081120] space-y-2.5">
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
                                u.suspended ? "border-emerald-300 text-emerald-700" : "border-red-200 text-red-600"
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
                      <p className="py-4 text-center text-xs text-[#5b6d87]">Nenhum usuário cadastrado ainda.</p>
                    )}
                  </div>
                )}

                {creatorTab === "codes" && (
                  <div className="space-y-4">
                    <form onSubmit={handleGenerateCode} className="grid gap-3 rounded-2xl border border-[#e4ebf5] p-4 sm:grid-cols-12">
                      <div className="sm:col-span-3">
                        <label className="text-[11px] font-semibold text-[#475569]">Liberar acesso para</label>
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
                        <label className="text-[11px] font-semibold text-[#475569]">Dias de duração</label>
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
                        <label className="text-[11px] font-semibold text-[#475569]">Observação / Cliente</label>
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
                              {!c.active && <span className="text-[10px] font-bold text-red-600">Revogado</span>}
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
                              {copiedCode === c.code ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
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
                        <p className="text-center text-xs text-[#5b6d87]">Nenhum código gerado ainda.</p>
                      )}
                    </div>
                  </div>
                )}

                {creatorTab === "community" && (
                  <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                    {creatorPosts.map((p) => (
                      <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e4ebf5] bg-white px-3.5 py-2.5 text-xs">
                        <div>
                          <p className="font-bold text-[#081120]">
                            {p.title} {p.reports > 0 && <span className="ml-1 text-red-600">({p.reports} denúncias)</span>}
                          </p>
                          <p className="text-[11px] text-[#5b6d87]">por {p.authorName} · {p.category}</p>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleAdminFeaturePost(p.id)}
                            className={`cursor-pointer rounded-lg border px-2.5 py-1 font-bold ${
                              p.featured ? "border-amber-400 bg-amber-50 text-amber-700" : "border-[#dbe6f5]"
                            }`}
                          >
                            {p.featured ? "★ Destaque" : "Destacar"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleAdminDeletePost(p.id)}
                            className="cursor-pointer rounded-lg border border-red-200 px-2.5 py-1 font-bold text-red-600"
                          >
                            Remover
                          </button>
                        </div>
                      </div>
                    ))}
                    {creatorPosts.length === 0 && (
                      <p className="py-4 text-center text-xs text-[#5b6d87]">Nenhuma publicação na Comunidade Digital ainda.</p>
                    )}
                  </div>
                )}

                {creatorTab === "tools" && (
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="space-y-2 rounded-2xl border border-[#e4ebf5] p-4">
                      <p className="text-xs font-bold text-[#081120]">Controle de Disponibilidade dos Módulos</p>
                      <div className="grid grid-cols-2 gap-2">
                        {Object.entries(creatorTools).map(([key, enabled]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => void handleAdminToggleTool(key)}
                            className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold ${
                              enabled ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"
                            }`}
                          >
                            <span className="uppercase">{key.replace("_", " ")}</span>
                            <span>{enabled ? "ATIVO" : "PAUSADO"}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2 rounded-2xl border border-[#e4ebf5] p-4">
                      <p className="text-xs font-bold text-[#081120]">Monitoramento & Logs de Erro ({creatorLogs.length})</p>
                      <div className="max-h-48 space-y-1.5 overflow-y-auto text-[11px]">
                        {creatorLogs.map((l) => (
                          <div key={l.id} className="rounded-lg bg-[#f8fbff] p-2">
                            <span className="font-mono-tech font-bold text-red-600">{l.route}</span>: {l.message}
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
            )}
          </div>
        )}
      </div>
    </div>
  );
}
