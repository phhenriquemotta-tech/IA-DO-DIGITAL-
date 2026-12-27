import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Calendar,
  Check,
  Copy,
  Crown,
  Lock,
  LogOut,
  Megaphone,
  MessageCircle,
  Plus,
  Search,
  Send,
  Shield,
  ShieldAlert,
  Unlock,
  UserCheck,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import type {
  CommunityPost,
  CommunityProfile,
  DigitalGroup,
  DigitalGroupCategory,
} from "../../types/studio";
import { safeFetchJson } from "../../lib/api";

const GROUP_CATEGORIES: Array<"Todas" | DigitalGroupCategory> = [
  "Todas",
  "Tecnologia",
  "IA",
  "Música",
  "Jogos",
  "Estudos",
  "Empreendedorismo",
  "Fotografia",
  "Design",
  "Entretenimento",
  "Criatividade",
];

interface GroupsHubSectionProps {
  posts: CommunityPost[];
  profiles: CommunityProfile[];
  activeActorId: string;
  canAct: boolean;
  isCreator: boolean;
  darkMode?: boolean;
  onPromptSignIn: () => void;
  onOpenPublishInGroup: (groupId: string) => void;
  onOpenProfile: (userId: string) => void;
  showNotice: (type: "ok" | "error", text: string) => void;
  renderPostCard: (post: CommunityPost) => React.ReactNode;
}

export function GroupsHubSection({
  posts,
  profiles,
  activeActorId,
  canAct,
  isCreator,
  darkMode,
  onPromptSignIn,
  onOpenPublishInGroup,
  onOpenProfile,
  showNotice,
  renderPostCard,
}: GroupsHubSectionProps) {
  const [groups, setGroups] = useState<DigitalGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [catFilter, setCatFilter] = useState<"Todas" | DigitalGroupCategory>("Todas");
  const [searchQ, setSearchQ] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState<string>("");
  const [innerTab, setInnerTab] = useState<"feed" | "chat" | "polls" | "events" | "members">("feed");

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newCat, setNewCat] = useState<DigitalGroupCategory>("Tecnologia");
  const [newVis, setNewVis] = useState<"public" | "private" | "approval">("public");
  const [newRulesText, setNewRulesText] = useState("Respeito mútuo entre criadores\nCompartilhe conteúdos originais");
  const [creating, setCreating] = useState(false);

  // Join with invite code modal
  const [inviteModalGroup, setInviteModalGroup] = useState<DigitalGroup | null>(null);
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Group Chat / Notice / Poll / Event drafts
  const [chatInput, setChatInput] = useState("");
  const [noticeInput, setNoticeInput] = useState("");
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOpt1, setPollOpt1] = useState("");
  const [pollOpt2, setPollOpt2] = useState("");
  const [evtTitle, setEvtTitle] = useState("");
  const [evtDesc, setEvtDesc] = useState("");
  const [evtDate, setEvtDate] = useState("");

  const profileMap = useMemo(() => new Map(profiles.map((p) => [p.userId, p])), [profiles]);

  const loadGroups = useCallback(async () => {
    setLoading(true);
    try {
      const res = await safeFetchJson<{ groups: DigitalGroup[] }>("/api/groups");
      setGroups(res.groups || []);
    } catch {
      // keep existing
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  const updateGroupInList = (updated: DigitalGroup) => {
    setGroups((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
  };

  const filteredGroups = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return groups.filter((g) => {
      if (catFilter !== "Todas" && g.category !== catFilter) return false;
      if (!q) return true;
      return g.name.toLowerCase().includes(q) || g.description.toLowerCase().includes(q);
    });
  }, [groups, catFilter, searchQ]);

  const selectedGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) || null,
    [groups, selectedGroupId],
  );

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    if (!newName.trim() || !newDesc.trim()) {
      showNotice("error", "Informe o nome e a descrição do Grupo Digital.");
      return;
    }
    setCreating(true);
    try {
      const rules = newRulesText
        .split(/\n+/)
        .map((r) => r.trim())
        .filter(Boolean)
        .slice(0, 10);
      const res = await safeFetchJson<{ group: DigitalGroup }>("/api/groups", {
        method: "POST",
        body: JSON.stringify({
          name: newName.trim(),
          description: newDesc.trim(),
          category: newCat,
          visibility: newVis,
          rules,
          actAsUserId: activeActorId || undefined,
        }),
      });
      setGroups((prev) => [res.group, ...prev]);
      setSelectedGroupId(res.group.id);
      setCreateOpen(false);
      setNewName("");
      setNewDesc("");
      showNotice("ok", `Grupo "${res.group.name}" criado com sucesso!`);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao criar grupo.");
    } finally {
      setCreating(false);
    }
  };

  const handleJoinGroup = async (g: DigitalGroup, codeOverride?: string) => {
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    if (g.visibility === "private" && !codeOverride && !isCreator) {
      setInviteModalGroup(g);
      setInviteCodeInput("");
      return;
    }
    try {
      const res = await safeFetchJson<{ status: string; group: DigitalGroup }>(
        `/api/groups/${g.id}/join`,
        {
          method: "POST",
          body: JSON.stringify({
            inviteCode: codeOverride,
            actAsUserId: activeActorId || undefined,
          }),
        },
      );
      updateGroupInList(res.group);
      setInviteModalGroup(null);
      if (res.status === "pending") {
        showNotice("ok", "Solicitação de entrada enviada aos administradores do grupo.");
      } else {
        setSelectedGroupId(res.group.id);
        showNotice("ok", `Você entrou em ${res.group.name}!`);
      }
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Não foi possível entrar no grupo.");
    }
  };

  const handleLeaveGroup = async (g: DigitalGroup) => {
    try {
      const res = await safeFetchJson<{ group: DigitalGroup }>(`/api/groups/${g.id}/leave`, {
        method: "POST",
        body: JSON.stringify({ actAsUserId: activeActorId || undefined }),
      });
      updateGroupInList(res.group);
      showNotice("ok", `Você saiu de ${g.name}.`);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao sair do grupo.");
    }
  };

  const handleApproveMember = async (gId: string, userId: string, action: "accept" | "reject") => {
    try {
      const res = await safeFetchJson<{ group: DigitalGroup }>(`/api/groups/${gId}/approve`, {
        method: "POST",
        body: JSON.stringify({ userId, action, actAsUserId: activeActorId || undefined }),
      });
      updateGroupInList(res.group);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao aprovar.");
    }
  };

  const handleSetRole = async (gId: string, userId: string, role: "admin" | "moderator" | "member") => {
    try {
      const res = await safeFetchJson<{ group: DigitalGroup }>(`/api/groups/${gId}/role`, {
        method: "POST",
        body: JSON.stringify({ userId, role, actAsUserId: activeActorId || undefined }),
      });
      updateGroupInList(res.group);
      showNotice("ok", "Permissão do membro atualizada.");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao atualizar cargo.");
    }
  };

  const handleBanMember = async (gId: string, userId: string, ban: boolean) => {
    try {
      const res = await safeFetchJson<{ group: DigitalGroup }>(`/api/groups/${gId}/ban`, {
        method: "POST",
        body: JSON.stringify({ userId, ban, actAsUserId: activeActorId || undefined }),
      });
      updateGroupInList(res.group);
      showNotice("ok", ban ? "Membro banido do grupo." : "Membro removido do grupo.");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro na moderação.");
    }
  };

  const handleSendGroupChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroup || !chatInput.trim()) return;
    try {
      const res = await safeFetchJson<{ group: DigitalGroup }>(
        `/api/groups/${selectedGroup.id}/messages`,
        {
          method: "POST",
          body: JSON.stringify({ text: chatInput.trim(), actAsUserId: activeActorId || undefined }),
        },
      );
      updateGroupInList(res.group);
      setChatInput("");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao enviar mensagem.");
    }
  };

  const handlePostNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroup || !noticeInput.trim()) return;
    try {
      const res = await safeFetchJson<{ group: DigitalGroup }>(
        `/api/groups/${selectedGroup.id}/notices`,
        {
          method: "POST",
          body: JSON.stringify({ text: noticeInput.trim(), actAsUserId: activeActorId || undefined }),
        },
      );
      updateGroupInList(res.group);
      setNoticeInput("");
      showNotice("ok", "Aviso fixado no grupo!");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao publicar aviso.");
    }
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroup || !pollQuestion.trim() || !pollOpt1.trim() || !pollOpt2.trim()) return;
    try {
      const res = await safeFetchJson<{ group: DigitalGroup }>(
        `/api/groups/${selectedGroup.id}/polls`,
        {
          method: "POST",
          body: JSON.stringify({
            question: pollQuestion.trim(),
            options: [pollOpt1.trim(), pollOpt2.trim()],
            actAsUserId: activeActorId || undefined,
          }),
        },
      );
      updateGroupInList(res.group);
      setPollQuestion("");
      setPollOpt1("");
      setPollOpt2("");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao criar enquete.");
    }
  };

  const handleVotePoll = async (pollId: string, optionId: string) => {
    if (!selectedGroup) return;
    try {
      const res = await safeFetchJson<{ group: DigitalGroup }>(
        `/api/groups/${selectedGroup.id}/polls/${pollId}/vote`,
        {
          method: "POST",
          body: JSON.stringify({ optionId, actAsUserId: activeActorId || undefined }),
        },
      );
      updateGroupInList(res.group);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao votar.");
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroup || !evtTitle.trim() || !evtDate) return;
    try {
      const res = await safeFetchJson<{ group: DigitalGroup }>(
        `/api/groups/${selectedGroup.id}/events`,
        {
          method: "POST",
          body: JSON.stringify({
            title: evtTitle.trim(),
            description: evtDesc.trim(),
            dateIso: new Date(evtDate).toISOString(),
            actAsUserId: activeActorId || undefined,
          }),
        },
      );
      updateGroupInList(res.group);
      setEvtTitle("");
      setEvtDesc("");
      setEvtDate("");
      showNotice("ok", "Evento adicionado ao grupo!");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao criar evento.");
    }
  };

  const handleRsvp = async (eventId: string) => {
    if (!selectedGroup) return;
    try {
      const res = await safeFetchJson<{ group: DigitalGroup }>(
        `/api/groups/${selectedGroup.id}/events/${eventId}/rsvp`,
        {
          method: "POST",
          body: JSON.stringify({ actAsUserId: activeActorId || undefined }),
        },
      );
      updateGroupInList(res.group);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao confirmar presença.");
    }
  };

  const handleReportGroup = async (g: DigitalGroup) => {
    try {
      await safeFetchJson("/api/reports", {
        method: "POST",
        body: JSON.stringify({
          targetType: "group",
          targetId: g.id,
          reason: `Denúncia enviada contra o grupo ${g.name}`,
          actAsUserId: activeActorId || undefined,
        }),
      });
      showNotice("ok", "Denúncia registrada para revisão da moderação.");
    } catch {
      showNotice("error", "Não foi possível registrar a denúncia.");
    }
  };

  const cardSurface = darkMode
    ? "border-slate-700 bg-slate-900 text-slate-100"
    : "border-[#dbe6f5] bg-white text-[#081120]";

  if (selectedGroup) {
    const isMember = Boolean(activeActorId && selectedGroup.memberIds.includes(activeActorId));
    const isAdmin = Boolean(
      isCreator ||
        (activeActorId &&
          (selectedGroup.ownerId === activeActorId || selectedGroup.adminIds.includes(activeActorId))),
    );
    const isMod = Boolean(
      isAdmin || (activeActorId && selectedGroup.moderatorIds.includes(activeActorId)),
    );
    const groupPosts = posts.filter((p) => p.groupId === selectedGroup.id);

    return (
      <div className="space-y-4">
        <div className={`overflow-hidden rounded-3xl border shadow-xs ${cardSurface}`}>
          <div className="bg-gradient-to-r from-[#081120] via-[#0b3ba8] to-[#2563eb] px-5 py-6 text-white">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <button
                  type="button"
                  onClick={() => setSelectedGroupId("")}
                  className="mb-2 cursor-pointer text-xs font-bold text-sky-200 hover:text-white"
                >
                  ← Voltar para todos os Grupos
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-extrabold">{selectedGroup.name}</h2>
                  <span className="rounded-lg bg-white/15 px-2.5 py-0.5 font-mono-tech text-[11px] font-bold">
                    {selectedGroup.category}
                  </span>
                </div>
                <p className="mt-1 max-w-2xl text-xs text-white/85">{selectedGroup.description}</p>
                <p className="mt-2 font-mono-tech text-[11px] text-sky-200">
                  {selectedGroup.memberIds.length} membros ·{" "}
                  {selectedGroup.visibility === "public"
                    ? "Público"
                    : selectedGroup.visibility === "private"
                    ? "Privado"
                    : "Com aprovação"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isMember && (
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(selectedGroup.inviteCode);
                      setCopiedInvite(true);
                      window.setTimeout(() => setCopiedInvite(false), 2000);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-bold text-white hover:bg-white/25"
                  >
                    {copiedInvite ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    Convite: {selectedGroup.inviteCode}
                  </button>
                )}
                {!isMember ? (
                  <button
                    type="button"
                    onClick={() => void handleJoinGroup(selectedGroup)}
                    className="cursor-pointer rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-[#0b3ba8]"
                  >
                    {selectedGroup.pendingIds.includes(activeActorId)
                      ? "Solicitação pendente"
                      : "Participar do Grupo"}
                  </button>
                ) : (
                  selectedGroup.ownerId !== activeActorId && (
                    <button
                      type="button"
                      onClick={() => void handleLeaveGroup(selectedGroup)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-white/15 px-3 py-2 text-xs font-bold text-white hover:bg-rose-600"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sair
                    </button>
                  )
                )}
                <button
                  type="button"
                  onClick={() => void handleReportGroup(selectedGroup)}
                  title="Denunciar grupo"
                  className="cursor-pointer rounded-xl bg-white/15 p-2 text-white hover:bg-rose-600"
                >
                  <ShieldAlert className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Avisos e Regras */}
          {(selectedGroup.notices.length > 0 || selectedGroup.rules.length > 0) && (
            <div className="grid gap-3 border-b border-[#e4ebf5] px-5 py-3 text-xs sm:grid-cols-2">
              <div>
                <p className="flex items-center gap-1.5 font-extrabold text-[#0b3ba8]">
                  <Megaphone className="h-3.5 w-3.5" /> Avisos do Grupo
                </p>
                {selectedGroup.notices[0] ? (
                  <p className="mt-1 text-[#52627a]">
                    <strong>{selectedGroup.notices[0].authorName}:</strong>{" "}
                    {selectedGroup.notices[0].text}
                  </p>
                ) : (
                  <p className="mt-1 text-[#94a3b8]">Nenhum aviso fixado.</p>
                )}
              </div>
              <div>
                <p className="flex items-center gap-1.5 font-extrabold text-[#0b3ba8]">
                  <Shield className="h-3.5 w-3.5" /> Regras da Comunidade
                </p>
                <p className="mt-1 text-[#52627a]">
                  {selectedGroup.rules.slice(0, 2).join(" · ")}
                </p>
              </div>
            </div>
          )}

          {/* Abas internas */}
          <div className="flex flex-wrap gap-1.5 px-5 py-3">
            {(
              [
                { id: "feed", label: `Publicações (${groupPosts.length})` },
                { id: "chat", label: `Chat (${selectedGroup.chatMessages.length})` },
                { id: "polls", label: `Enquetes (${selectedGroup.polls.length})` },
                { id: "events", label: `Eventos (${selectedGroup.events.length})` },
                { id: "members", label: `Participantes (${selectedGroup.memberIds.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setInnerTab(t.id)}
                className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold ${
                  innerTab === t.id
                    ? "bg-[#0b3ba8] text-white"
                    : "border border-[#dbe6f5] text-[#52627a] hover:bg-[#f4f8fd]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Conteúdo das Abas */}
        {innerTab === "feed" && (
          <div className="space-y-4">
            {isMember && (
              <div className={`flex items-center justify-between rounded-2xl border px-4 py-3 ${cardSurface}`}>
                <p className="text-xs font-semibold text-[#52627a]">
                  Compartilhe ideias, imagens, links ou vídeos com os membros deste grupo.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenPublishInGroup(selectedGroup.id)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-3.5 py-2 text-xs font-extrabold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Publicar no Grupo
                </button>
              </div>
            )}
            {groupPosts.length === 0 ? (
              <div className={`rounded-3xl border p-8 text-center text-xs text-[#64748b] ${cardSurface}`}>
                Nenhuma publicação exclusiva neste grupo ainda. Seja o primeiro a publicar!
              </div>
            ) : (
              groupPosts.map((p) => renderPostCard(p))
            )}
          </div>
        )}

        {innerTab === "chat" && (
          <div className={`space-y-3 rounded-3xl border p-5 ${cardSurface}`}>
            {isMod && (
              <form onSubmit={handlePostNotice} className="flex gap-2 border-b border-[#e4ebf5] pb-3">
                <input
                  type="text"
                  value={noticeInput}
                  onChange={(e) => setNoticeInput(e.target.value)}
                  placeholder="Fixar um aviso oficial no topo do grupo..."
                  className="flex-1 rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs text-[#081120]"
                />
                <button
                  type="submit"
                  className="cursor-pointer rounded-xl bg-[#081120] px-3.5 py-2 text-xs font-bold text-white"
                >
                  Fixar Aviso
                </button>
              </form>
            )}

            <div className="max-h-[380px] space-y-2.5 overflow-y-auto pr-1">
              {selectedGroup.chatMessages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-2xl p-3 text-xs ${
                    m.senderId === activeActorId ? "ml-auto max-w-[85%] bg-[#0b3ba8] text-white" : "max-w-[85%] bg-[#f4f8fd] text-[#081120]"
                  }`}
                >
                  <p className="font-extrabold opacity-85">@{m.senderHandle}</p>
                  <p className="mt-0.5 leading-relaxed">{m.text}</p>
                </div>
              ))}
              {selectedGroup.chatMessages.length === 0 && (
                <p className="py-8 text-center text-xs text-[#64748b]">
                  Comece a conversa com os participantes do grupo.
                </p>
              )}
            </div>

            {isMember && (
              <form onSubmit={handleSendGroupChat} className="flex gap-2 pt-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Escreva uma mensagem no grupo..."
                  className="flex-1 rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3.5 py-2.5 text-xs text-[#081120]"
                />
                <button
                  type="submit"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white"
                >
                  <Send className="h-3.5 w-3.5" /> Enviar
                </button>
              </form>
            )}
          </div>
        )}

        {innerTab === "polls" && (
          <div className="space-y-4">
            {isMember && (
              <form onSubmit={handleCreatePoll} className={`space-y-2.5 rounded-3xl border p-5 ${cardSurface}`}>
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#0b3ba8]">
                  <BarChart3 className="h-4 w-4" /> Criar Enquete do Grupo
                </p>
                <input
                  type="text"
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  placeholder="Pergunta da enquete..."
                  className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs text-[#081120]"
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={pollOpt1}
                    onChange={(e) => setPollOpt1(e.target.value)}
                    placeholder="Opção 1"
                    className="rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs text-[#081120]"
                  />
                  <input
                    type="text"
                    value={pollOpt2}
                    onChange={(e) => setPollOpt2(e.target.value)}
                    placeholder="Opção 2"
                    className="rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs text-[#081120]"
                  />
                </div>
                <button
                  type="submit"
                  className="cursor-pointer rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white"
                >
                  Lançar Enquete
                </button>
              </form>
            )}
            {selectedGroup.polls.map((poll) => {
              const total = poll.options.reduce((s, o) => s + o.votes.length, 0);
              return (
                <div key={poll.id} className={`space-y-2 rounded-3xl border p-5 ${cardSurface}`}>
                  <p className="text-sm font-extrabold">{poll.question}</p>
                  {poll.options.map((opt) => {
                    const pct = total > 0 ? Math.round((opt.votes.length / total) * 100) : 0;
                    const voted = opt.votes.includes(activeActorId);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => void handleVotePoll(poll.id, opt.id)}
                        className={`relative flex w-full cursor-pointer items-center justify-between overflow-hidden rounded-xl border px-3.5 py-2 text-xs font-bold ${
                          voted ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]" : "border-[#dbe6f5]"
                        }`}
                      >
                        <span>{opt.text}</span>
                        <span className="font-mono-tech">{pct}% ({opt.votes.length})</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}

        {innerTab === "events" && (
          <div className="space-y-4">
            {isMember && (
              <form onSubmit={handleCreateEvent} className={`space-y-2.5 rounded-3xl border p-5 ${cardSurface}`}>
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#0b3ba8]">
                  <Calendar className="h-4 w-4" /> Agendar Encontro / Evento
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={evtTitle}
                    onChange={(e) => setEvtTitle(e.target.value)}
                    placeholder="Nome do evento"
                    className="rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs text-[#081120]"
                  />
                  <input
                    type="datetime-local"
                    value={evtDate}
                    onChange={(e) => setEvtDate(e.target.value)}
                    className="rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs text-[#081120]"
                  />
                </div>
                <input
                  type="text"
                  value={evtDesc}
                  onChange={(e) => setEvtDesc(e.target.value)}
                  placeholder="Link da sala ou detalhes do encontro..."
                  className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs text-[#081120]"
                />
                <button
                  type="submit"
                  className="cursor-pointer rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white"
                >
                  Criar Evento
                </button>
              </form>
            )}
            {selectedGroup.events.map((evt) => {
              const going = evt.attendeeIds.includes(activeActorId);
              return (
                <div key={evt.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-3xl border p-5 ${cardSurface}`}>
                  <div>
                    <p className="font-display text-sm font-extrabold">{evt.title}</p>
                    <p className="text-xs text-[#52627a]">{evt.description}</p>
                    <p className="mt-1 font-mono-tech text-[11px] font-bold text-[#0b3ba8]">
                      {new Date(evt.dateIso).toLocaleString("pt-BR")} · {evt.attendeeIds.length} confirmados
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRsvp(evt.id)}
                    className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold ${
                      going ? "bg-emerald-600 text-white" : "bg-[#0b3ba8] text-white"
                    }`}
                  >
                    {going ? "Presença Confirmada" : "Confirmar Presença"}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {innerTab === "members" && (
          <div className={`space-y-4 rounded-3xl border p-5 ${cardSurface}`}>
            {isMod && selectedGroup.pendingIds.length > 0 && (
              <div className="space-y-2 border-b border-[#e4ebf5] pb-4">
                <p className="text-xs font-extrabold text-[#0b3ba8]">
                  Solicitações Aguardando Aprovação ({selectedGroup.pendingIds.length})
                </p>
                {selectedGroup.pendingIds.map((uid) => {
                  const prof = profileMap.get(uid);
                  return (
                    <div key={uid} className="flex items-center justify-between rounded-xl border border-[#e4ebf5] px-3 py-2 text-xs">
                      <span className="font-bold">
                        {prof?.name || "Membro"} (@{prof?.handle || uid.slice(-5)})
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleApproveMember(selectedGroup.id, uid, "accept")}
                          className="cursor-pointer rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white"
                        >
                          Aprovar
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleApproveMember(selectedGroup.id, uid, "reject")}
                          className="cursor-pointer rounded-lg border border-rose-300 px-2.5 py-1 font-bold text-rose-600"
                        >
                          Recusar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-2">
              {selectedGroup.memberIds.map((uid) => {
                const prof = profileMap.get(uid);
                const role =
                  uid === selectedGroup.ownerId
                    ? "Fundador"
                    : selectedGroup.adminIds.includes(uid)
                    ? "Admin"
                    : selectedGroup.moderatorIds.includes(uid)
                    ? "Moderador"
                    : "Membro";
                return (
                  <div key={uid} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e4ebf5] px-3.5 py-2.5 text-xs">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(uid)}
                      className="cursor-pointer text-left hover:underline"
                    >
                      <span className="font-extrabold">{prof?.name || "Membro"}</span>{" "}
                      <span className="text-[#64748b]">@{prof?.handle || uid.slice(-5)}</span>
                      <span className="ml-2 font-mono-tech text-[10px] font-bold uppercase text-[#0b3ba8]">
                        {role}
                      </span>
                    </button>

                    {isMod && uid !== selectedGroup.ownerId && uid !== activeActorId && (
                      <div className="flex flex-wrap gap-1.5">
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleSetRole(
                                selectedGroup.id,
                                uid,
                                selectedGroup.moderatorIds.includes(uid) ? "member" : "moderator",
                              )
                            }
                            className="cursor-pointer rounded-lg border border-[#dbe6f5] px-2 py-1 text-[11px] font-bold text-[#0b3ba8]"
                          >
                            {selectedGroup.moderatorIds.includes(uid) ? "Remover Mod" : "Promover Mod"}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleBanMember(selectedGroup.id, uid, true)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-bold text-rose-600"
                        >
                          <UserMinus className="h-3 w-3" /> Remover
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Cabeçalho Grupos Digitais */}
      <div className={`rounded-3xl border p-5 shadow-xs ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[#0b3ba8]">
              Comunidade Digital · Grupos Públicos, Privados e por Aprovação
            </p>
            <h2 className="font-display text-xl font-extrabold">GRUPOS DIGITAIS</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!canAct) {
                onPromptSignIn();
                return;
              }
              setCreateOpen(true);
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[#0b3ba8] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#092f87]"
          >
            <Plus className="h-4 w-4" /> Criar Novo Grupo
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Buscar grupos por tema ou interesse..."
              className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fafc] py-2 pl-9 pr-3 text-xs text-[#081120] focus:border-[#0b3ba8] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {GROUP_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold ${
                catFilter === cat
                  ? "bg-[#0b3ba8] text-white"
                  : "border border-[#dbe6f5] text-[#52627a] hover:bg-[#f4f8fd]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de Grupos */}
      {loading ? (
        <div className={`rounded-3xl border p-8 text-center text-xs text-[#64748b] ${cardSurface}`}>
          Carregando Grupos Digitais...
        </div>
      ) : filteredGroups.length === 0 ? (
        <div className={`rounded-3xl border p-8 text-center text-xs text-[#64748b] ${cardSurface}`}>
          Nenhum grupo encontrado nesta categoria ainda. Crie o primeiro Grupo Digital acima!
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filteredGroups.map((g) => {
            const isMember = Boolean(activeActorId && g.memberIds.includes(activeActorId));
            return (
              <div
                key={g.id}
                className={`flex flex-col justify-between rounded-3xl border p-5 shadow-xs transition-all hover:border-[#0b3ba8]/40 ${cardSurface}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono-tech text-[10px] font-bold uppercase text-[#0b3ba8]">
                        {g.category} · {g.visibility === "public" ? "Público" : g.visibility === "private" ? "Privado" : "Aprovação"}
                      </span>
                      <h3 className="mt-0.5 font-display text-base font-extrabold">{g.name}</h3>
                    </div>
                    {g.visibility === "private" ? (
                      <Lock className="h-4 w-4 text-[#64748b]" />
                    ) : (
                      <Unlock className="h-4 w-4 text-emerald-600" />
                    )}
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs text-[#52627a]">{g.description}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#e4ebf5] pt-3">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-[#64748b]">
                    <Users className="h-3.5 w-3.5 text-[#0b3ba8]" />
                    {g.memberIds.length} participantes
                  </span>
                  {isMember ? (
                    <button
                      type="button"
                      onClick={() => setSelectedGroupId(g.id)}
                      className="cursor-pointer rounded-xl bg-[#dfeefd] px-3.5 py-1.5 text-xs font-extrabold text-[#0b3ba8] hover:bg-[#cbe3fc]"
                    >
                      Abrir Grupo
                    </button>
                  ) : (
                    <div className="flex gap-1.5">
                      {g.visibility === "public" && (
                        <button
                          type="button"
                          onClick={() => setSelectedGroupId(g.id)}
                          className="cursor-pointer rounded-xl border border-[#dbe6f5] px-3 py-1.5 text-xs font-bold"
                        >
                          Visualizar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleJoinGroup(g)}
                        className="cursor-pointer rounded-xl bg-[#0b3ba8] px-3.5 py-1.5 text-xs font-extrabold text-white"
                      >
                        Entrar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Criar Grupo */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleCreateGroup} className="w-full max-w-md space-y-3 rounded-3xl bg-white p-5 text-[#081120] shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold">Criar Grupo Digital</h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="cursor-pointer rounded-lg p-1 text-[#52627a]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nome do Grupo (ex.: Designers IA Brasil)"
              className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3.5 py-2.5 text-xs font-semibold"
            />
            <textarea
              rows={2}
              required
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Sobre o que é este grupo?"
              className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3.5 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as DigitalGroupCategory)}
                className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-bold"
              >
                {GROUP_CATEGORIES.filter((c) => c !== "Todas").map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={newVis}
                onChange={(e) => setNewVis(e.target.value as "public" | "private" | "approval")}
                className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-bold"
              >
                <option value="public">Público</option>
                <option value="approval">Entrada com aprovação</option>
                <option value="private">Privado (convite)</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#52627a]">Regras (uma por linha)</label>
              <textarea
                rows={3}
                value={newRulesText}
                onChange={(e) => setNewRulesText(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={creating}
              className="w-full cursor-pointer rounded-2xl bg-[#0b3ba8] py-3 text-xs font-extrabold text-white disabled:opacity-50"
            >
              {creating ? "Criando grupo..." : "Criar Grupo Digital"}
            </button>
          </form>
        </div>
      )}

      {/* Modal Convite Grupo Privado */}
      {inviteModalGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-xs space-y-3 rounded-3xl bg-white p-5 text-[#081120]">
            <h4 className="font-display text-sm font-extrabold">Entrar em {inviteModalGroup.name}</h4>
            <p className="text-xs text-[#52627a]">Digite o código de convite fornecido por um administrador:</p>
            <input
              type="text"
              value={inviteCodeInput}
              onChange={(e) => setInviteCodeInput(e.target.value)}
              placeholder="Ex.: DG-A1B2C3"
              className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 font-mono-tech text-xs font-bold uppercase"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setInviteModalGroup(null)}
                className="flex-1 cursor-pointer rounded-xl border border-[#dbe6f5] py-2 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleJoinGroup(inviteModalGroup, inviteCodeInput)}
                className="flex-1 cursor-pointer rounded-xl bg-[#0b3ba8] py-2 text-xs font-extrabold text-white"
              >
                Entrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
