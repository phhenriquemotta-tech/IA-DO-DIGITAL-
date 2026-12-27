import { useCallback, useEffect, useState } from "react";
import {
  Award,
  BarChart3,
  Calendar,
  Crown,
  Flame,
  Hash,
  MessageSquarePlus,
  ThumbsUp,
  Trophy,
} from "lucide-react";
import type {
  AchievementBadge,
  CommunityPost,
  DigitalChallenge,
  PlatformFeedbackItem,
} from "../../types/studio";
import { safeFetchJson } from "../../lib/api";

interface GrowthOverviewResponse {
  trends: Array<{ tag: string; count: number; engagement: number }>;
  rankings: {
    daily: Array<{ userId: string; name: string; handle: string; avatarUrl?: string; verified: boolean; followersCount: number; score: number }>;
    weekly: Array<{ userId: string; name: string; handle: string; avatarUrl?: string; verified: boolean; followersCount: number; score: number }>;
    monthly: Array<{ userId: string; name: string; handle: string; avatarUrl?: string; verified: boolean; followersCount: number; score: number }>;
  };
  insights: {
    postsCount: number;
    totalLikes: number;
    totalComments: number;
    totalViews: number;
    followersCount: number;
    groupsCount: number;
  };
  achievements: AchievementBadge[];
}

interface DigitalGrowthSectionProps {
  mode: "ranking" | "insights";
  posts: CommunityPost[];
  activeActorId: string;
  canAct: boolean;
  darkMode?: boolean;
  onSelectHashtag: (tag: string) => void;
  onOpenProfile: (userId: string) => void;
  onPromptSignIn: () => void;
  showNotice: (type: "ok" | "error", text: string) => void;
}

export function DigitalGrowthSection({
  mode,
  posts,
  activeActorId,
  canAct,
  darkMode,
  onSelectHashtag,
  onOpenProfile,
  onPromptSignIn,
  showNotice,
}: DigitalGrowthSectionProps) {
  const [growth, setGrowth] = useState<GrowthOverviewResponse | null>(null);
  const [challenges, setChallenges] = useState<DigitalChallenge[]>([]);
  const [feedbackItems, setFeedbackItems] = useState<PlatformFeedbackItem[]>([]);
  const [rankingWindow, setRankingWindow] = useState<"daily" | "weekly" | "monthly">("weekly");

  // Feedback form
  const [fbTopic, setFbTopic] = useState<"sugestao" | "bug" | "melhoria" | "grupos">("sugestao");
  const [fbText, setFbText] = useState("");

  // Challenge form
  const [chgTitle, setChgTitle] = useState("");
  const [chgDesc, setChgDesc] = useState("");
  const [chgTag, setChgTag] = useState("");

  const loadAll = useCallback(async () => {
    try {
      const [g, c, f] = await Promise.all([
        safeFetchJson<GrowthOverviewResponse>("/api/growth/overview"),
        safeFetchJson<{ challenges: DigitalChallenge[] }>("/api/challenges"),
        safeFetchJson<{ items: PlatformFeedbackItem[] }>("/api/feedback"),
      ]);
      setGrowth(g);
      setChallenges(c.challenges || []);
      setFeedbackItems(f.items || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleJoinChallenge = async (id: string) => {
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    try {
      const res = await safeFetchJson<{ challenge: DigitalChallenge }>(`/api/challenges/${id}/join`, {
        method: "POST",
        body: JSON.stringify({ actAsUserId: activeActorId || undefined }),
      });
      setChallenges((prev) => prev.map((c) => (c.id === id ? res.challenge : c)));
      showNotice("ok", `Você entrou no desafio #${res.challenge.hashtag}!`);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao participar.");
    }
  };

  const handleCreateChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    if (!chgTitle.trim() || !chgDesc.trim()) return;
    try {
      const res = await safeFetchJson<{ challenge: DigitalChallenge }>("/api/challenges", {
        method: "POST",
        body: JSON.stringify({
          title: chgTitle.trim(),
          description: chgDesc.trim(),
          hashtag: chgTag.trim() || "DesafioDigital",
          actAsUserId: activeActorId || undefined,
        }),
      });
      setChallenges((prev) => [res.challenge, ...prev]);
      setChgTitle("");
      setChgDesc("");
      setChgTag("");
      showNotice("ok", "Desafio publicado na Comunidade Digital!");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao criar desafio.");
    }
  };

  const handleSendFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    if (!fbText.trim()) return;
    try {
      const res = await safeFetchJson<{ item: PlatformFeedbackItem }>("/api/feedback", {
        method: "POST",
        body: JSON.stringify({
          topic: fbTopic,
          text: fbText.trim(),
          actAsUserId: activeActorId || undefined,
        }),
      });
      setFeedbackItems((prev) => [res.item, ...prev]);
      setFbText("");
      showNotice("ok", "Sugestão enviada para a comunidade!");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao enviar.");
    }
  };

  const handleVoteFeedback = async (id: string) => {
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    try {
      const res = await safeFetchJson<{ item: PlatformFeedbackItem }>(`/api/feedback/${id}/vote`, {
        method: "POST",
        body: JSON.stringify({ actAsUserId: activeActorId || undefined }),
      });
      setFeedbackItems((prev) => prev.map((f) => (f.id === id ? res.item : f)));
    } catch {
      // ignore
    }
  };

  const cardSurface = darkMode
    ? "border-slate-700 bg-slate-900 text-slate-100"
    : "border-[#dbe6f5] bg-white text-[#081120]";

  const scheduledPosts = posts.filter(
    (p) => p.authorId === activeActorId && (p.status === "scheduled" || p.status === "draft"),
  );

  if (mode === "ranking") {
    const rankList = growth?.rankings?.[rankingWindow] || [];
    return (
      <div className="space-y-4">
        {/* Hashtags em Alta */}
        <div className={`rounded-3xl border p-5 shadow-xs ${cardSurface}`}>
          <h3 className="flex items-center gap-2 font-display text-base font-extrabold">
            <Flame className="h-4 w-4 text-[#0b3ba8]" />
            Tendências & Hashtags em Alta
          </h3>
          {growth && growth.trends.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {growth.trends.map((t) => (
                <button
                  key={t.tag}
                  type="button"
                  onClick={() => onSelectHashtag(t.tag)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3 py-1.5 text-xs font-bold text-[#0b3ba8] hover:bg-[#dfeefd]"
                >
                  <Hash className="h-3 w-3" />
                  <span>{t.tag}</span>
                  <span className="font-mono-tech text-[10px] text-[#64748b]">{t.count}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-xs text-[#64748b]">
              As hashtags mais usadas nas publicações aparecem aqui automaticamente.
            </p>
          )}
        </div>

        {/* Ranking de Criadores */}
        <div className={`rounded-3xl border p-5 shadow-xs ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-display text-base font-extrabold">
              <Trophy className="h-4 w-4 text-[#0b3ba8]" />
              Ranking de Criadores
            </h3>
            <div className="flex gap-1">
              {(
                [
                  { id: "daily", label: "Diário" },
                  { id: "weekly", label: "Semanal" },
                  { id: "monthly", label: "Mensal" },
                ] as const
              ).map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setRankingWindow(w.id)}
                  className={`cursor-pointer rounded-xl px-3 py-1 text-xs font-bold ${
                    rankingWindow === w.id
                      ? "bg-[#0b3ba8] text-white"
                      : "border border-[#dbe6f5] text-[#52627a]"
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-2">
            {rankList.map((r, idx) => (
              <button
                key={r.userId}
                type="button"
                onClick={() => onOpenProfile(r.userId)}
                className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-[#e4ebf5] px-4 py-2.5 text-left hover:bg-[#f8fbff]"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono-tech text-sm font-extrabold text-[#0b3ba8]">
                    #{idx + 1}
                  </span>
                  <div>
                    <p className="text-xs font-extrabold">{r.name}</p>
                    <p className="text-[11px] text-[#64748b]">
                      @{r.handle} · {r.followersCount} seguidores
                    </p>
                  </div>
                </div>
                <span className="font-mono-tech text-xs font-extrabold text-[#0b3ba8]">
                  {r.score} pts
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Desafios */}
        <div className={`space-y-3 rounded-3xl border p-5 shadow-xs ${cardSurface}`}>
          <h3 className="flex items-center gap-2 font-display text-base font-extrabold">
            <Award className="h-4 w-4 text-[#0b3ba8]" />
            Desafios Criativos
          </h3>
          {canAct && (
            <form onSubmit={handleCreateChallenge} className="grid gap-2 border-b border-[#e4ebf5] pb-3 sm:grid-cols-3">
              <input
                type="text"
                value={chgTitle}
                onChange={(e) => setChgTitle(e.target.value)}
                placeholder="Título do desafio"
                className="rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs text-[#081120]"
              />
              <input
                type="text"
                value={chgDesc}
                onChange={(e) => setChgDesc(e.target.value)}
                placeholder="Regra curta"
                className="rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs text-[#081120]"
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={chgTag}
                  onChange={(e) => setChgTag(e.target.value)}
                  placeholder="#hashtag"
                  className="w-24 rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-2.5 py-2 text-xs text-[#081120]"
                />
                <button
                  type="submit"
                  className="flex-1 cursor-pointer rounded-xl bg-[#0b3ba8] px-3 py-2 text-xs font-bold text-white"
                >
                  Lançar
                </button>
              </div>
            </form>
          )}
          <div className="space-y-2">
            {challenges.map((c) => {
              const joined = c.participantIds.includes(activeActorId);
              return (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e4ebf5] p-3.5 text-xs">
                  <div>
                    <p className="font-extrabold">
                      {c.title} <span className="text-[#0b3ba8]">#{c.hashtag}</span>
                    </p>
                    <p className="text-[#52627a]">{c.description}</p>
                    <p className="mt-1 font-mono-tech text-[10px] text-[#64748b]">
                      {c.participantIds.length} participantes
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleJoinChallenge(c.id)}
                    className={`cursor-pointer rounded-xl px-3.5 py-2 font-bold ${
                      joined ? "bg-[#dfeefd] text-[#0b3ba8]" : "bg-[#0b3ba8] text-white"
                    }`}
                  >
                    {joined ? "Participando" : "Participar"}
                  </button>
                </div>
              );
            })}
            {challenges.length === 0 && (
              <p className="text-xs text-[#64748b]">Nenhum desafio ativo no momento.</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Insights */}
      {growth?.insights && (
        <div className={`rounded-3xl border p-5 shadow-xs ${cardSurface}`}>
          <h3 className="flex items-center gap-2 font-display text-base font-extrabold">
            <BarChart3 className="h-4 w-4 text-[#0b3ba8]" />
            Insights de Desempenho
          </h3>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { label: "Publicações", val: growth.insights.postsCount },
              { label: "DigiLoves Recebidos", val: growth.insights.totalLikes },
              { label: "Comentários", val: growth.insights.totalComments },
              { label: "Visualizações", val: growth.insights.totalViews },
              { label: "Seguidores", val: growth.insights.followersCount },
              { label: "Grupos Participando", val: growth.insights.groupsCount },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl border border-[#e4ebf5] p-3.5">
                <p className="text-[11px] font-semibold text-[#64748b]">{item.label}</p>
                <p className="mt-1 font-mono-tech text-xl font-extrabold text-[#0b3ba8]">
                  {item.val}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Conquistas */}
      {growth?.achievements && (
        <div className={`rounded-3xl border p-5 shadow-xs ${cardSurface}`}>
          <h3 className="flex items-center gap-2 font-display text-base font-extrabold">
            <Crown className="h-4 w-4 text-[#0b3ba8]" />
            Conquistas & Badges
          </h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {growth.achievements.map((ach) => (
              <div
                key={ach.id}
                className={`rounded-2xl border p-4 ${
                  ach.unlocked ? "border-[#0b3ba8]/40 bg-[#f4f8fd] text-[#081120]" : "border-[#e4ebf5] opacity-75"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-extrabold">{ach.title}</span>
                  <span className="font-mono-tech text-[10px] font-bold uppercase text-[#0b3ba8]">
                    {ach.unlocked ? "Desbloqueada" : `${ach.progress}/${ach.target}`}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#52627a]">{ach.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Agenda e Rascunhos */}
      <div className={`rounded-3xl border p-5 shadow-xs ${cardSurface}`}>
        <h3 className="flex items-center gap-2 font-display text-base font-extrabold">
          <Calendar className="h-4 w-4 text-[#0b3ba8]" />
          Agenda & Rascunhos ({scheduledPosts.length})
        </h3>
        {scheduledPosts.length === 0 ? (
          <p className="mt-2 text-xs text-[#64748b]">
            Você pode salvar rascunhos ou agendar publicações ao clicar em Publicar.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {scheduledPosts.map((sp) => (
              <div key={sp.id} className="flex items-center justify-between rounded-xl border border-[#e4ebf5] px-3.5 py-2.5 text-xs">
                <div>
                  <p className="font-extrabold">{sp.title}</p>
                  <p className="text-[11px] text-[#64748b]">
                    {sp.status === "draft"
                      ? "Rascunho salvo"
                      : `Agendada para ${sp.scheduledAt ? new Date(sp.scheduledAt).toLocaleString("pt-BR") : ""}`}
                  </p>
                </div>
                <span className="font-mono-tech text-[10px] font-bold uppercase text-[#0b3ba8]">
                  {sp.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Feedback & Melhorias */}
      <div className={`space-y-3 rounded-3xl border p-5 shadow-xs ${cardSurface}`}>
        <h3 className="flex items-center gap-2 font-display text-base font-extrabold">
          <MessageSquarePlus className="h-4 w-4 text-[#0b3ba8]" />
          Central de Sugestões & Feedback
        </h3>
        <form onSubmit={handleSendFeedback} className="flex flex-wrap gap-2">
          <select
            value={fbTopic}
            onChange={(e) => setFbTopic(e.target.value as "sugestao" | "bug" | "melhoria" | "grupos")}
            className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-bold text-[#081120]"
          >
            <option value="sugestao">Sugestão</option>
            <option value="melhoria">Melhoria</option>
            <option value="grupos">Comunidade & Grupos Digitais</option>
            <option value="bug">Reportar Bug</option>
          </select>
          <input
            type="text"
            value={fbText}
            onChange={(e) => setFbText(e.target.value)}
            placeholder="Envie sua sugestão para evoluirmos a plataforma..."
            className="min-w-[200px] flex-1 rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs text-[#081120]"
          />
          <button
            type="submit"
            className="cursor-pointer rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white"
          >
            Enviar
          </button>
        </form>
        <div className="space-y-2">
          {feedbackItems.slice(0, 8).map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#e4ebf5] px-3.5 py-2.5 text-xs">
              <div>
                <p className="font-semibold">{item.text}</p>
                <p className="text-[10px] text-[#64748b]">por {item.authorName} · {item.topic}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleVoteFeedback(item.id)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
                  item.votes.includes(activeActorId)
                    ? "bg-[#0b3ba8] text-white"
                    : "border border-[#dbe6f5]"
                }`}
              >
                <ThumbsUp className="h-3 w-3" /> {item.votes.length}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
