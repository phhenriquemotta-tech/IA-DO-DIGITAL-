import { useCallback, useEffect, useState } from "react";
import {
  BadgeCheck,
  Check,
  MessageCircle,
  Search,
  Sparkles,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import type { CommunityProfile, DigitalMatchRequest, UserAchievementUnlock } from "../../types/studio";
import { safeFetchJson } from "../../lib/api";
import { ParticleLoader } from "../fx/ParticleLoader";

interface MatchSuggestion {
  profile: CommunityProfile;
  sharedInterests: string[];
  compatibilityScore: number;
  matchStatus: "none" | "sent" | "received" | "connected" | "rejected";
  requestId: string | null;
}

interface MatchRequestEnriched extends DigitalMatchRequest {
  senderProfile?: CommunityProfile | null;
  receiverProfile?: CommunityProfile | null;
}

interface DigitalMatchSectionProps {
  activeActorId: string;
  canAct: boolean;
  darkMode?: boolean;
  myProfile: CommunityProfile | null;
  onOpenProfile: (userId: string) => void;
  onStartChat: (userId: string) => void;
  onPromptSignIn: () => void;
  showNotice: (type: "ok" | "error", text: string) => void;
  onAchievement?: (ach: UserAchievementUnlock) => void;
}

const SKILL_FILTERS = [
  "Todos",
  "IA",
  "Design",
  "Vídeo",
  "Marketing",
  "Programação",
  "Música",
  "Fotografia",
  "Ebooks",
  "Sites",
];

export function DigitalMatchSection({
  activeActorId,
  canAct,
  darkMode = false,
  myProfile,
  onOpenProfile,
  onStartChat,
  onPromptSignIn,
  showNotice,
  onAchievement,
}: DigitalMatchSectionProps) {
  const [suggestions, setSuggestions] = useState<MatchSuggestion[]>([]);
  const [requests, setRequests] = useState<MatchRequestEnriched[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [skillFilter, setSkillFilter] = useState("Todos");
  const [myInterestsDraft, setMyInterestsDraft] = useState<string>(
    (myProfile?.interests || []).join(", "),
  );
  const [savingInterests, setSavingInterests] = useState(false);
  const [noteByTarget, setNoteByTarget] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    setMyInterestsDraft((myProfile?.interests || []).join(", "));
  }, [myProfile?.interests]);

  const actParam = activeActorId ? `&actAsUserId=${encodeURIComponent(activeActorId)}` : "";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sugRes, reqRes] = await Promise.all([
        safeFetchJson<{ suggestions: MatchSuggestion[] }>(
          `/api/match/suggestions?q=${encodeURIComponent(searchQuery)}&skill=${encodeURIComponent(skillFilter)}${actParam}`,
        ),
        canAct
          ? safeFetchJson<{ requests: MatchRequestEnriched[] }>(
              `/api/match/requests?${actParam.replace(/^&/, "")}`,
            )
          : Promise.resolve({ requests: [] }),
      ]);
      setSuggestions(sugRes.suggestions || []);
      setRequests(reqRes.requests || []);
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  }, [searchQuery, skillFilter, actParam, canAct]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveInterests = async () => {
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    setSavingInterests(true);
    try {
      const list = myInterestsDraft
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 12);
      await safeFetchJson<{ profile: CommunityProfile }>("/api/community/feed-preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          interests: list,
          actAsUserId: activeActorId || undefined,
        }),
      });
      showNotice("ok", "Seus interesses do Digital Match foram salvos.");
      void loadData();
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao salvar interesses.");
    } finally {
      setSavingInterests(false);
    }
  };

  const handleConnect = async (targetUserId: string) => {
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    setBusyId(targetUserId);
    try {
      await safeFetchJson<{ request: DigitalMatchRequest }>("/api/match/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId,
          note: noteByTarget[targetUserId] || undefined,
          actAsUserId: activeActorId || undefined,
        }),
      });
      showNotice("ok", "Convite de conexão enviado!");
      setNoteByTarget((prev) => ({ ...prev, [targetUserId]: "" }));
      void loadData();
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao enviar convite.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRespond = async (requestId: string, action: "accept" | "reject") => {
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    setBusyId(requestId);
    try {
      const res = await safeFetchJson<{
        request: DigitalMatchRequest;
        achievement?: UserAchievementUnlock | null;
      }>(`/api/match/requests/${encodeURIComponent(requestId)}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          actAsUserId: activeActorId || undefined,
        }),
      });
      if (res.achievement && onAchievement) {
        onAchievement(res.achievement);
      }
      showNotice(
        "ok",
        action === "accept" ? "Conexão aceita! Agora vocês podem conversar no DigiChat." : "Convite recusado.",
      );
      void loadData();
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao responder convite.");
    } finally {
      setBusyId(null);
    }
  };

  const pendingIncoming = requests.filter(
    (r) => r.receiverId === activeActorId && r.status === "pending",
  );

  const cardSurface = darkMode
    ? "border-slate-800 bg-[#0b1324] text-slate-100"
    : "border-[#dbe6f5] bg-white text-[#081120]";

  return (
    <div className="ai-enter-soft space-y-5">
      {/* Header panel */}
      <div className="ai-holo-card relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#0b3ba8] dark:text-[#93c5fd]">
              <Sparkles className="h-3.5 w-3.5" />
              Conexões por interesses e habilidades
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#081120] dark:text-white">
              Digital Match
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#475569] dark:text-slate-300">
              Encontre criadores, colaboradores e parceiros de projeto com base exclusivamente em interesses criativos, habilidades e categorias de trabalho.
            </p>
          </div>

          <div className="flex w-full flex-col gap-2 sm:flex-row lg:max-w-md">
            <input
              type="text"
              value={myInterestsDraft}
              onChange={(e) => setMyInterestsDraft(e.target.value)}
              placeholder="Seus interesses: IA, Design, Vídeo..."
              className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs ${
                darkMode
                  ? "border-slate-700 bg-slate-900 text-white placeholder:text-slate-400"
                  : "border-[#cbdcf2] bg-white text-[#081120] placeholder:text-[#64748b]"
              }`}
            />
            <button
              type="button"
              onClick={() => void handleSaveInterests()}
              disabled={savingInterests}
              className="ai-btn-interactive shrink-0 cursor-pointer rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
            >
              {savingInterests ? "Salvando..." : "Atualizar interesses"}
            </button>
          </div>
        </div>
      </div>

      {/* Incoming requests */}
      {pendingIncoming.length > 0 && (
        <div className={`rounded-3xl border p-4 sm:p-5 ${cardSurface}`}>
          <h3 className="flex items-center gap-2 font-display text-sm font-extrabold">
            <Users className="h-4 w-4 text-[#0b3ba8] dark:text-[#60a5fa]" />
            Convites recebidos ({pendingIncoming.length})
          </h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {pendingIncoming.map((reqItem) => {
              const sender = reqItem.senderProfile;
              return (
                <div
                  key={reqItem.id}
                  className={`flex flex-col gap-2 rounded-2xl border p-3.5 ${
                    darkMode ? "border-slate-800 bg-slate-900/70" : "border-[#dbe6f5] bg-[#f4f8fd]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(reqItem.senderId)}
                      className="cursor-pointer text-left hover:underline"
                    >
                      <p className="text-xs font-extrabold">{sender?.name || "Criador"}</p>
                      <p className="text-[11px] text-[#64748b]">@{sender?.handle || "usuario"}</p>
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === reqItem.id}
                        onClick={() => void handleRespond(reqItem.id, "accept")}
                        className="ai-btn-interactive inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#0b3ba8] px-3 py-1.5 text-[11px] font-bold text-white"
                      >
                        <Check className="h-3.5 w-3.5" /> Aceitar
                      </button>
                      <button
                        type="button"
                        disabled={busyId === reqItem.id}
                        onClick={() => void handleRespond(reqItem.id, "reject")}
                        className="cursor-pointer rounded-xl border border-[#cbdcf2] px-2.5 py-1.5 text-[11px] font-semibold text-[#475569] hover:bg-white dark:border-slate-700 dark:text-slate-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {reqItem.note && (
                    <p className="text-[11px] text-[#475569] dark:text-slate-300">“{reqItem.note}”</p>
                  )}
                  {reqItem.sharedInterests.length > 0 && (
                    <p className="text-[11px] font-semibold text-[#0b3ba8] dark:text-[#93c5fd]">
                      Em comum: {reqItem.sharedInterests.join(" · ")}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Search & skill filters */}
      <div className={`space-y-3 rounded-3xl border p-4 ${cardSurface}`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar criadores por nome, habilidade ou interesse..."
              className={`w-full rounded-xl border py-2 pl-9 pr-3 text-xs ${
                darkMode
                  ? "border-slate-700 bg-slate-900 text-white placeholder:text-slate-400"
                  : "border-[#dbe6f5] bg-[#f8fbff] text-[#081120] placeholder:text-[#64748b]"
              }`}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SKILL_FILTERS.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSkillFilter(cat)}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-[11px] font-bold transition-colors ${
                skillFilter === cat
                  ? "bg-[#0b3ba8] text-white"
                  : darkMode
                  ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  : "bg-[#f1f6fd] text-[#334155] hover:bg-[#dfeefd]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Results grid */}
      {loading ? (
        <div className="flex justify-center py-10">
          <ParticleLoader label="Buscando conexões compatíveis..." />
        </div>
      ) : suggestions.length === 0 ? (
        <div className={`rounded-3xl border border-dashed p-8 text-center text-xs ${cardSurface}`}>
          Nenhum perfil encontrado para esse filtro. Tente outra habilidade ou atualize seus interesses.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {suggestions.map((entry) => {
            const { profile, sharedInterests, compatibilityScore, matchStatus, requestId } = entry;
            const tags = Array.from(new Set([...(profile.skills || []), ...(profile.interests || [])])).slice(0, 4);
            return (
              <div
                key={profile.userId}
                className={`ai-float-card flex flex-col justify-between rounded-3xl border p-4 ${cardSurface}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(profile.userId)}
                      className="flex min-w-0 cursor-pointer items-center gap-2.5 text-left"
                    >
                      {profile.avatarUrl ? (
                        <img
                          src={profile.avatarUrl}
                          alt={profile.name}
                          className="h-11 w-11 shrink-0 rounded-full border border-[#bfdbfe] object-cover"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0b3ba8] to-[#3b82f6] font-display text-sm font-extrabold text-white">
                          {profile.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="flex items-center gap-1 truncate text-sm font-extrabold">
                          <span className="truncate">{profile.name}</span>
                          {profile.verified && (
                            <BadgeCheck className="h-4 w-4 shrink-0 text-[#0b3ba8] dark:text-[#60a5fa]" />
                          )}
                        </p>
                        <p className="truncate text-[11px] text-[#64748b]">@{profile.handle}</p>
                      </div>
                    </button>
                    <span className="shrink-0 font-mono-tech text-xs font-extrabold text-[#0b3ba8] dark:text-[#93c5fd]">
                      {compatibilityScore}%
                    </span>
                  </div>

                  {/* Compatibility bar */}
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e4ebf5] dark:bg-slate-800">
                    <div
                      className="ai-progress-glow h-full rounded-full"
                      style={{ width: `${compatibilityScore}%` }}
                    />
                  </div>

                  <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[#475569] dark:text-slate-300">
                    {profile.bio || "Criador ativo na Comunidade Digital."}
                  </p>

                  {sharedInterests.length > 0 && (
                    <p className="mt-2 text-[11px] font-bold text-[#0b3ba8] dark:text-[#93c5fd]">
                      Interesses em comum: {sharedInterests.slice(0, 3).join(" · ")}
                    </p>
                  )}

                  {tags.length > 0 && (
                    <p className="mt-1.5 text-[11px] text-[#64748b] dark:text-slate-400">
                      {tags.join(" · ")}
                    </p>
                  )}
                </div>

                <div className="mt-4 space-y-2">
                  {matchStatus === "none" && (
                    <>
                      <input
                        type="text"
                        value={noteByTarget[profile.userId] || ""}
                        onChange={(e) =>
                          setNoteByTarget((prev) => ({ ...prev, [profile.userId]: e.target.value }))
                        }
                        placeholder="Mensagem rápida (opcional)..."
                        className={`w-full rounded-xl border px-3 py-1.5 text-[11px] ${
                          darkMode
                            ? "border-slate-700 bg-slate-900 text-white"
                            : "border-[#dbe6f5] bg-[#f8fbff] text-[#081120]"
                        }`}
                      />
                      <button
                        type="button"
                        disabled={busyId === profile.userId}
                        onClick={() => void handleConnect(profile.userId)}
                        className="ai-btn-interactive flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0b3ba8] px-3 py-2 text-xs font-bold text-white"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        {busyId === profile.userId ? "Enviando..." : "Conectar para colaborar"}
                      </button>
                    </>
                  )}
                  {matchStatus === "sent" && (
                    <div className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] py-2 text-center text-xs font-bold text-[#0b3ba8] dark:border-blue-900 dark:bg-blue-950/40 dark:text-[#93c5fd]">
                      Convite enviado
                    </div>
                  )}
                  {matchStatus === "received" && requestId && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleRespond(requestId, "accept")}
                        className="ai-btn-interactive flex-1 cursor-pointer rounded-xl bg-[#0b3ba8] py-2 text-xs font-bold text-white"
                      >
                        Aceitar
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRespond(requestId, "reject")}
                        className="cursor-pointer rounded-xl border border-[#cbdcf2] px-3 py-2 text-xs font-semibold text-[#475569]"
                      >
                        Recusar
                      </button>
                    </div>
                  )}
                  {matchStatus === "connected" && (
                    <button
                      type="button"
                      onClick={() => onStartChat(profile.userId)}
                      className="ai-btn-interactive flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#0b3ba8] bg-[#dfeefd] px-3 py-2 text-xs font-bold text-[#0b3ba8]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Conversar no DigiChat
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
