import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Clock,
  Film,
  Heart,
  History,
  ListVideo,
  MessageCircle,
  Play,
  Plus,
  Search,
  Send,
  ThumbsUp,
  Tv,
  Users,
  Video,
  X,
} from "lucide-react";
import type {
  DigitalPlayChannel,
  DigitalPlayPlaylist,
  DigitalPlayVideo,
} from "../../types/studio";
import { safeFetchJson } from "../../lib/api";

interface DigitalPlaySectionProps {
  activeActorId: string;
  canAct: boolean;
  darkMode?: boolean;
  onPromptSignIn: () => void;
  onOpenProfile: (userId: string) => void;
  showNotice: (type: "ok" | "error", text: string) => void;
}

const PLAY_CATEGORIES = ["Todos", "Tecnologia", "IA", "Design", "Tutoriais", "Música", "Negócios", "Entretenimento"];

export function DigitalPlaySection({
  activeActorId,
  canAct,
  darkMode,
  onPromptSignIn,
  onOpenProfile,
  showNotice,
}: DigitalPlaySectionProps) {
  const [channels, setChannels] = useState<DigitalPlayChannel[]>([]);
  const [videos, setVideos] = useState<DigitalPlayVideo[]>([]);
  const [playlists, setPlaylists] = useState<DigitalPlayPlaylist[]>([]);
  const [historyIds, setHistoryIds] = useState<string[]>([]);
  const [subTab, setSubTab] = useState<"explore" | "popular" | "history" | "manage">("explore");
  const [catFilter, setCatFilter] = useState("Todos");
  const [searchQ, setSearchQ] = useState("");
  const [activeVideoId, setActiveVideoId] = useState<string>("");
  const [activeChannelId, setActiveChannelId] = useState<string>("");
  const [commentDraft, setCommentDraft] = useState("");

  // Create Channel
  const [createChannelOpen, setCreateChannelOpen] = useState(false);
  const [chName, setChName] = useState("");
  const [chDesc, setChDesc] = useState("");

  // Upload Video
  const [uploadOpen, setUploadOpen] = useState(false);
  const [vidChannelId, setVidChannelId] = useState("");
  const [vidTitle, setVidTitle] = useState("");
  const [vidDesc, setVidDesc] = useState("");
  const [vidCat, setVidCat] = useState("Tecnologia");
  const [vidPlaylistId, setVidPlaylistId] = useState("");
  const [vidUrl, setVidUrl] = useState("");
  const [vidThumb, setVidThumb] = useState("");
  const [uploading, setUploading] = useState(false);

  // New Playlist
  const [newPlaylistTitle, setNewPlaylistTitle] = useState("");
  const [newPlaylistChannelId, setNewPlaylistChannelId] = useState("");

  const loadPlay = useCallback(async () => {
    try {
      const res = await safeFetchJson<{
        channels: DigitalPlayChannel[];
        videos: DigitalPlayVideo[];
        playlists: DigitalPlayPlaylist[];
        historyIds: string[];
      }>("/api/play/overview");
      setChannels(res.channels || []);
      setVideos(res.videos || []);
      setPlaylists(res.playlists || []);
      setHistoryIds(res.historyIds || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadPlay();
  }, [loadPlay]);

  const channelMap = useMemo(() => new Map(channels.map((c) => [c.id, c])), [channels]);
  const myChannels = useMemo(
    () => channels.filter((c) => c.ownerId === activeActorId),
    [channels, activeActorId],
  );
  const activeVideo = useMemo(
    () => videos.find((v) => v.id === activeVideoId) || null,
    [videos, activeVideoId],
  );
  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeChannelId) || null,
    [channels, activeChannelId],
  );

  const visibleVideos = useMemo(() => {
    let base = [...videos];
    if (activeChannel) base = base.filter((v) => v.channelId === activeChannel.id);
    if (subTab === "history") {
      const map = new Map(videos.map((v) => [v.id, v]));
      return historyIds.map((id) => map.get(id)).filter((v): v is DigitalPlayVideo => Boolean(v));
    }
    if (catFilter !== "Todos") base = base.filter((v) => v.category === catFilter);
    if (searchQ.trim()) {
      const q = searchQ.trim().toLowerCase();
      base = base.filter(
        (v) => v.title.toLowerCase().includes(q) || v.description.toLowerCase().includes(q),
      );
    }
    if (subTab === "popular") {
      base.sort((a, b) => b.views - a.views || b.likes.length - a.likes.length);
    }
    return base;
  }, [videos, activeChannel, subTab, historyIds, catFilter, searchQ]);

  const openVideo = async (vid: DigitalPlayVideo) => {
    setActiveVideoId(vid.id);
    try {
      const res = await safeFetchJson<{ video: DigitalPlayVideo }>(`/api/play/videos/${vid.id}/view`, {
        method: "POST",
      });
      setVideos((prev) => prev.map((v) => (v.id === vid.id ? res.video : v)));
      setHistoryIds((prev) => [vid.id, ...prev.filter((id) => id !== vid.id)]);
    } catch {
      // ignore
    }
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    if (!chName.trim()) return;
    try {
      const res = await safeFetchJson<{ channel: DigitalPlayChannel }>("/api/play/channels", {
        method: "POST",
        body: JSON.stringify({
          name: chName.trim(),
          description: chDesc.trim(),
          actAsUserId: activeActorId || undefined,
        }),
      });
      setChannels((prev) => [res.channel, ...prev]);
      setVidChannelId(res.channel.id);
      setCreateChannelOpen(false);
      setChName("");
      setChDesc("");
      showNotice("ok", `Canal "${res.channel.name}" criado no Digital Play!`);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao criar canal.");
    }
  };

  const handleToggleSubscribe = async (channelId: string) => {
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    try {
      const res = await safeFetchJson<{ channel: DigitalPlayChannel }>(
        `/api/play/channels/${channelId}/subscribe`,
        {
          method: "POST",
          body: JSON.stringify({ actAsUserId: activeActorId || undefined }),
        },
      );
      setChannels((prev) => prev.map((c) => (c.id === channelId ? res.channel : c)));
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao inscrever-se.");
    }
  };

  const handleUploadVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    const targetCh = vidChannelId || myChannels[0]?.id;
    if (!targetCh || !vidTitle.trim() || !vidUrl) {
      showNotice("error", "Selecione um canal seu, título e um arquivo de vídeo.");
      return;
    }
    setUploading(true);
    try {
      const res = await safeFetchJson<{ video: DigitalPlayVideo }>("/api/play/videos", {
        method: "POST",
        body: JSON.stringify({
          channelId: targetCh,
          title: vidTitle.trim(),
          description: vidDesc.trim(),
          category: vidCat,
          playlistId: vidPlaylistId || undefined,
          videoUrl: vidUrl,
          thumbnailUrl: vidThumb || undefined,
          actAsUserId: activeActorId || undefined,
        }),
      });
      setVideos((prev) => [res.video, ...prev]);
      setUploadOpen(false);
      setVidTitle("");
      setVidDesc("");
      setVidUrl("");
      setVidThumb("");
      setActiveVideoId(res.video.id);
      showNotice("ok", "Vídeo publicado no Digital Play!");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao publicar vídeo.");
    } finally {
      setUploading(false);
    }
  };

  const handleLikeVideo = async (videoId: string) => {
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    try {
      const res = await safeFetchJson<{ video: DigitalPlayVideo }>(`/api/play/videos/${videoId}/like`, {
        method: "POST",
        body: JSON.stringify({ actAsUserId: activeActorId || undefined }),
      });
      setVideos((prev) => prev.map((v) => (v.id === videoId ? res.video : v)));
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao curtir.");
    }
  };

  const handleCommentVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVideo || !commentDraft.trim()) return;
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    try {
      const res = await safeFetchJson<{ video: DigitalPlayVideo }>(
        `/api/play/videos/${activeVideo.id}/comment`,
        {
          method: "POST",
          body: JSON.stringify({ text: commentDraft.trim(), actAsUserId: activeActorId || undefined }),
        },
      );
      setVideos((prev) => prev.map((v) => (v.id === activeVideo.id ? res.video : v)));
      setCommentDraft("");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao comentar.");
    }
  };

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    const chId = newPlaylistChannelId || myChannels[0]?.id;
    if (!chId || !newPlaylistTitle.trim()) return;
    try {
      const res = await safeFetchJson<{ playlist: DigitalPlayPlaylist }>("/api/play/playlists", {
        method: "POST",
        body: JSON.stringify({
          channelId: chId,
          title: newPlaylistTitle.trim(),
          actAsUserId: activeActorId || undefined,
        }),
      });
      setPlaylists((prev) => [res.playlist, ...prev]);
      setNewPlaylistTitle("");
      showNotice("ok", "Playlist criada!");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao criar playlist.");
    }
  };

  const cardSurface = darkMode
    ? "border-slate-700 bg-slate-900 text-slate-100"
    : "border-[#dbe6f5] bg-white text-[#081120]";

  return (
    <div className="space-y-4">
      {/* Cabeçalho Digital Play */}
      <div className={`rounded-3xl border p-5 shadow-xs ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[#0b3ba8]">
              Plataforma de Vídeos Longos & Canais
            </p>
            <h2 className="font-display text-xl font-extrabold">DIGITAL PLAY</h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                if (!canAct) {
                  onPromptSignIn();
                  return;
                }
                setCreateChannelOpen(true);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#dbe6f5] px-3.5 py-2 text-xs font-extrabold text-[#0b3ba8] hover:bg-[#f4f8fd]"
            >
              <Tv className="h-3.5 w-3.5" /> Criar Canal
            </button>
            <button
              type="button"
              onClick={() => {
                if (!canAct) {
                  onPromptSignIn();
                  return;
                }
                if (myChannels.length === 0) {
                  setCreateChannelOpen(true);
                  showNotice("ok", "Crie seu canal primeiro para enviar vídeos!");
                } else {
                  setVidChannelId(myChannels[0].id);
                  setUploadOpen(true);
                }
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#092f87]"
            >
              <Plus className="h-3.5 w-3.5" /> Publicar Vídeo
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {(
            [
              { id: "explore", label: "Explorar" },
              { id: "popular", label: "Populares" },
              { id: "history", label: "Histórico" },
              { id: "manage", label: "Painel do Criador" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSubTab(t.id);
                setActiveChannelId("");
              }}
              className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-bold ${
                subTab === t.id
                  ? "bg-[#0b3ba8] text-white"
                  : "border border-[#dbe6f5] text-[#52627a]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {subTab !== "manage" && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Buscar vídeos e tutoriais..."
                className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fafc] py-2 pl-9 pr-3 text-xs text-[#081120]"
              />
            </div>
            <div className="flex gap-1 overflow-x-auto">
              {PLAY_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatFilter(c)}
                  className={`shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold ${
                    catFilter === c
                      ? "bg-[#dfeefd] text-[#0b3ba8]"
                      : "text-[#52627a] hover:bg-[#f4f8fd]"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Player Ativo */}
      {activeVideo && (
        <div className={`overflow-hidden rounded-3xl border shadow-xs ${cardSurface}`}>
          <div className="bg-black">
            <video
              key={activeVideo.id}
              src={activeVideo.videoUrl}
              poster={activeVideo.thumbnailUrl}
              controls
              autoPlay
              className="aspect-video w-full max-h-[480px] object-contain"
            />
          </div>
          <div className="space-y-3 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-extrabold">{activeVideo.title}</h3>
                <p className="text-xs text-[#52627a]">
                  {activeVideo.views} visualizações · {activeVideo.category}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleLikeVideo(activeVideo.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold ${
                    activeVideo.likes.includes(activeActorId)
                      ? "bg-rose-600 text-white"
                      : "border border-[#dbe6f5]"
                  }`}
                >
                  <ThumbsUp className="h-3.5 w-3.5" /> {activeVideo.likes.length}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveVideoId("")}
                  className="cursor-pointer rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs font-bold"
                >
                  Fechar player
                </button>
              </div>
            </div>

            {(() => {
              const ch = channelMap.get(activeVideo.channelId);
              if (!ch) return null;
              const isSub = ch.subscribers.includes(activeActorId);
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e4ebf5] bg-[#f8fbff] p-3 text-[#081120]">
                  <button
                    type="button"
                    onClick={() => setActiveChannelId(ch.id)}
                    className="cursor-pointer text-left"
                  >
                    <p className="text-sm font-extrabold">{ch.name}</p>
                    <p className="text-[11px] text-[#64748b]">{ch.subscribers.length} inscritos</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleSubscribe(ch.id)}
                    className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold ${
                      isSub ? "bg-[#dfeefd] text-[#0b3ba8]" : "bg-[#0b3ba8] text-white"
                    }`}
                  >
                    {isSub ? "Inscrito" : "Inscrever-se"}
                  </button>
                </div>
              );
            })()}

            {activeVideo.description && (
              <p className="text-xs leading-relaxed text-[#52627a]">{activeVideo.description}</p>
            )}

            {/* Comentários */}
            <div className="space-y-2 border-t border-[#e4ebf5] pt-3">
              <p className="text-xs font-extrabold">
                Comentários ({activeVideo.comments.length})
              </p>
              <form onSubmit={handleCommentVideo} className="flex gap-2">
                <input
                  type="text"
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  placeholder="Adicione um comentário neste vídeo..."
                  className="flex-1 rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs text-[#081120]"
                />
                <button
                  type="submit"
                  className="cursor-pointer rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white"
                >
                  Comentar
                </button>
              </form>
              <div className="max-h-40 space-y-1.5 overflow-y-auto">
                {activeVideo.comments.map((c) => (
                  <div key={c.id} className="rounded-xl bg-[#f8fafc] px-3 py-2 text-xs text-[#081120]">
                    <strong className="mr-1.5">@{c.authorHandle || c.authorName}</strong>
                    <span>{c.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Canal Selecionado Header */}
      {activeChannel && (
        <div className={`flex flex-wrap items-center justify-between gap-3 rounded-3xl border p-5 ${cardSurface}`}>
          <div>
            <button
              type="button"
              onClick={() => setActiveChannelId("")}
              className="cursor-pointer text-xs font-bold text-[#0b3ba8]"
            >
              ← Ver todos os canais
            </button>
            <h3 className="mt-1 font-display text-lg font-extrabold">{activeChannel.name}</h3>
            <p className="text-xs text-[#52627a]">{activeChannel.description}</p>
            <p className="mt-1 font-mono-tech text-[11px] font-bold text-[#0b3ba8]">
              {activeChannel.subscribers.length} inscritos ·{" "}
              {playlists.filter((p) => p.channelId === activeChannel.id).length} playlists
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleToggleSubscribe(activeChannel.id)}
            className="cursor-pointer rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-extrabold text-white"
          >
            {activeChannel.subscribers.includes(activeActorId) ? "Inscrito" : "Inscrever-se"}
          </button>
        </div>
      )}

      {/* Painel do Criador de Canal */}
      {subTab === "manage" ? (
        <div className={`space-y-4 rounded-3xl border p-5 ${cardSurface}`}>
          <h3 className="font-display text-base font-extrabold">Gerenciar Canais e Playlists</h3>
          {myChannels.length === 0 ? (
            <p className="text-xs text-[#64748b]">Você ainda não criou um canal no Digital Play.</p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                {myChannels.map((ch) => (
                  <div key={ch.id} className="rounded-2xl border border-[#e4ebf5] p-4">
                    <p className="font-display text-sm font-extrabold">{ch.name}</p>
                    <p className="text-xs text-[#52627a]">{ch.subscribers.length} inscritos</p>
                    <p className="mt-1 text-xs text-[#64748b]">
                      {videos.filter((v) => v.channelId === ch.id).length} vídeos publicados
                    </p>
                  </div>
                ))}
              </div>
              <form onSubmit={handleCreatePlaylist} className="flex flex-wrap gap-2 border-t border-[#e4ebf5] pt-4">
                <select
                  value={newPlaylistChannelId || myChannels[0]?.id}
                  onChange={(e) => setNewPlaylistChannelId(e.target.value)}
                  className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-bold text-[#081120]"
                >
                  {myChannels.map((ch) => (
                    <option key={ch.id} value={ch.id}>{ch.name}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newPlaylistTitle}
                  onChange={(e) => setNewPlaylistTitle(e.target.value)}
                  placeholder="Nome da nova Playlist (ex.: Curso de IA)"
                  className="min-w-[200px] flex-1 rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs text-[#081120]"
                />
                <button
                  type="submit"
                  className="cursor-pointer rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-extrabold text-white"
                >
                  Criar Playlist
                </button>
              </form>
            </>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleVideos.map((v) => {
            const ch = channelMap.get(v.channelId);
            return (
              <div
                key={v.id}
                onClick={() => void openVideo(v)}
                className={`group cursor-pointer overflow-hidden rounded-3xl border shadow-xs transition-all hover:-translate-y-0.5 ${cardSurface}`}
              >
                <div className="relative aspect-video bg-[#081120]">
                  {v.thumbnailUrl ? (
                    <img src={v.thumbnailUrl} alt={v.title} className="h-full w-full object-cover" />
                  ) : (
                    <video src={v.videoUrl} muted className="h-full w-full object-cover" />
                  )}
                  <span className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-[#0b3ba8]/90 text-white shadow-md">
                    <Play className="h-4 w-4 fill-current" />
                  </span>
                </div>
                <div className="p-4">
                  <p className="line-clamp-2 font-display text-sm font-extrabold">{v.title}</p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (ch) setActiveChannelId(ch.id);
                    }}
                    className="mt-1 text-xs font-bold text-[#0b3ba8] hover:underline"
                  >
                    {ch?.name || "Canal Digital"}
                  </button>
                  <p className="mt-1 font-mono-tech text-[11px] text-[#64748b]">
                    {v.views} visualizações · {v.likes.length} curtidas
                  </p>
                </div>
              </div>
            );
          })}
          {visibleVideos.length === 0 && (
            <div className={`col-span-full rounded-3xl border p-8 text-center text-xs text-[#64748b] ${cardSurface}`}>
              Nenhum vídeo disponível nesta visualização do Digital Play ainda.
            </div>
          )}
        </div>
      )}

      {/* Modal Criar Canal */}
      {createChannelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleCreateChannel} className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-5 text-[#081120] shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold">Criar Canal Digital Play</h3>
              <button type="button" onClick={() => setCreateChannelOpen(false)} className="cursor-pointer rounded-lg p-1 text-[#52627a]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              type="text"
              required
              value={chName}
              onChange={(e) => setChName(e.target.value)}
              placeholder="Nome do canal (ex.: Estúdio PH)"
              className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3.5 py-2.5 text-xs font-semibold"
            />
            <textarea
              rows={2}
              value={chDesc}
              onChange={(e) => setChDesc(e.target.value)}
              placeholder="Descrição do canal..."
              className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3.5 py-2 text-xs"
            />
            <button type="submit" className="w-full cursor-pointer rounded-2xl bg-[#0b3ba8] py-3 text-xs font-extrabold text-white">
              Criar Canal
            </button>
          </form>
        </div>
      )}

      {/* Modal Publicar Vídeo Longo */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleUploadVideo} className="max-h-[90dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-3xl bg-white p-5 text-[#081120] shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold">Publicar Vídeo no Digital Play</h3>
              <button type="button" onClick={() => setUploadOpen(false)} className="cursor-pointer rounded-lg p-1 text-[#52627a]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <select
              value={vidChannelId || myChannels[0]?.id}
              onChange={(e) => setVidChannelId(e.target.value)}
              className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-bold"
            >
              {myChannels.map((ch) => (
                <option key={ch.id} value={ch.id}>{ch.name}</option>
              ))}
            </select>
            <input
              type="text"
              required
              value={vidTitle}
              onChange={(e) => setVidTitle(e.target.value)}
              placeholder="Título do vídeo..."
              className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3.5 py-2.5 text-xs font-semibold"
            />
            <textarea
              rows={2}
              value={vidDesc}
              onChange={(e) => setVidDesc(e.target.value)}
              placeholder="Descrição completa e capítulos..."
              className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3.5 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={vidCat}
                onChange={(e) => setVidCat(e.target.value)}
                className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-bold"
              >
                {PLAY_CATEGORIES.filter((c) => c !== "Todos").map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={vidPlaylistId}
                onChange={(e) => setVidPlaylistId(e.target.value)}
                className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-bold"
              >
                <option value="">Sem playlist</option>
                {playlists
                  .filter((p) => p.ownerId === activeActorId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>{p.title}</option>
                  ))}
              </select>
            </div>
            <div className="space-y-2 text-xs">
              <label className="block font-bold">Arquivo de vídeo (.mp4 / .webm, até 30 MB):</label>
              <input
                type="file"
                accept="video/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 30 * 1024 * 1024) {
                    showNotice("error", "Limite de 30 MB por envio direto.");
                    return;
                  }
                  const r = new FileReader();
                  r.onload = () => setVidUrl(String(r.result || ""));
                  r.readAsDataURL(file);
                }}
                className="w-full text-xs"
              />
              <label className="block font-bold">Miniatura / Capa (opcional):</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const r = new FileReader();
                  r.onload = () => setVidThumb(String(r.result || ""));
                  r.readAsDataURL(file);
                }}
                className="w-full text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={uploading}
              className="w-full cursor-pointer rounded-2xl bg-[#0b3ba8] py-3 text-xs font-extrabold text-white disabled:opacity-50"
            >
              {uploading ? "Enviando vídeo..." : "Publicar no Digital Play"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
