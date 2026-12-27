import { useEffect, useState } from "react";
import {
  Heart,
  Layers,
  Plus,
  Repeat2,
  Trash2,
  X,
} from "lucide-react";
import type { CommunityPost, DigitalRemix } from "../../types/studio";
import { TranslationControl } from "./TranslationControl";

interface DigitalRemixSectionProps {
  posts: CommunityPost[];
  activeActorId: string;
  canAct: boolean;
  isCreator: boolean;
  darkMode: boolean;
  initialOriginalPostId?: string | null;
  onOpenProfile: (userId: string) => void;
  onPromptSignIn: () => void;
  onPostsRefresh?: () => void;
  showNotice: (kind: "ok" | "error", msg: string) => void;
}

export function DigitalRemixSection({
  posts,
  activeActorId,
  canAct,
  isCreator,
  darkMode,
  initialOriginalPostId,
  onOpenProfile,
  onPromptSignIn,
  onPostsRefresh,
  showNotice,
}: DigitalRemixSectionProps) {
  const [remixes, setRemixes] = useState<DigitalRemix[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterPostId, setFilterPostId] = useState<string>(initialOriginalPostId || "");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [targetPost, setTargetPost] = useState<CommunityPost | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [customText, setCustomText] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaType, setMediaType] = useState<"image" | "video" | undefined>(undefined);
  const [shareToFeed, setShareToFeed] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fetchRemixes = async () => {
    setLoading(true);
    try {
      const qs = filterPostId ? `?originalPostId=${encodeURIComponent(filterPostId)}` : "";
      const res = await fetch(`/api/remix${qs}`);
      if (!res.ok) throw new Error("Falha ao carregar remixes.");
      const data = (await res.json()) as { remixes?: DigitalRemix[] };
      setRemixes(data.remixes || []);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao carregar remixes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchRemixes();
  }, [filterPostId]);

  useEffect(() => {
    if (initialOriginalPostId) {
      setFilterPostId(initialOriginalPostId);
      const found = posts.find((p) => p.id === initialOriginalPostId);
      if (found) {
        setTargetPost(found);
        setTitle(`Remix: ${found.title}`.slice(0, 80));
        setShowCreateModal(true);
      }
    }
  }, [initialOriginalPostId]);

  const remixablePosts = posts.filter((p) => !p.status || p.status === "published");

  const openCreator = (post?: CommunityPost) => {
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    const chosen = post || remixablePosts[0] || null;
    if (!chosen) {
      showNotice("error", "Nenhuma publicação disponível para remix ainda.");
      return;
    }
    setTargetPost(chosen);
    setTitle(`Remix: ${chosen.title}`.slice(0, 80));
    setDescription("");
    setCustomText("");
    setMediaUrl("");
    setMediaType(undefined);
    setShareToFeed(true);
    setShowCreateModal(true);
  };

  const handleFilePick = (file: File) => {
    const isVid = file.type.startsWith("video/");
    const isImg = file.type.startsWith("image/");
    if (!isVid && !isImg) {
      showNotice("error", "Envie uma imagem ou vídeo válido.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setMediaUrl(reader.result);
        setMediaType(isVid ? "video" : "image");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateRemix = async () => {
    if (!targetPost) return;
    if (!title.trim() || (!description.trim() && !customText.trim() && !mediaUrl)) {
      showNotice("error", "Adicione título e uma descrição, texto próprio ou mídia.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/remix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalPostId: targetPost.id,
          title: title.trim(),
          description: description.trim(),
          customText: customText.trim(),
          mediaUrl: mediaUrl || undefined,
          mediaType,
          shareToFeed,
          actAsUserId: activeActorId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Não foi possível criar o remix.");
      showNotice("ok", shareToFeed ? "Remix publicado e compartilhado no feed com créditos!" : "Remix criado com créditos originais!");
      setShowCreateModal(false);
      await fetchRemixes();
      if (shareToFeed) onPostsRefresh?.();
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao criar remix.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLike = async (remixId: string) => {
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    try {
      const res = await fetch(`/api/remix/${remixId}/like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actAsUserId: activeActorId }),
      });
      const data = await res.json();
      if (res.ok && data.remix) {
        setRemixes((prev) => prev.map((r) => (r.id === remixId ? data.remix : r)));
      }
    } catch {
      // ignore
    }
  };

  const handleDelete = async (remixId: string) => {
    try {
      const res = await fetch(`/api/remix/${remixId}?actAsUserId=${encodeURIComponent(activeActorId)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sem permissão para excluir remix.");
      setRemixes((prev) => prev.filter((r) => r.id !== remixId));
      showNotice("ok", "Remix removido. A publicação original permanece preservada.");
      onPostsRefresh?.();
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao excluir remix.");
    }
  };

  const cardCls = darkMode
    ? "border-slate-800 bg-[#0f172a] text-slate-100"
    : "border-[#dbe6f5] bg-white text-[#081120]";

  return (
    <section className="ai-enter-soft space-y-5">
      <div className={`rounded-3xl border p-5 shadow-xs sm:p-6 ${cardCls}`}>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0b3ba8] dark:text-[#93c5fd]">
              Recriação com Créditos Automáticos
            </p>
            <h2 className="mt-1 flex items-center gap-2 font-display text-2xl font-extrabold">
              <Layers className="h-6 w-6 text-[#0b3ba8] dark:text-[#60a5fa]" />
              Digital Remix
            </h2>
            <p className="mt-1 text-xs text-[#64748b] dark:text-slate-400">
              Recrie publicações autorizadas preservando sempre a autoria original e gerando novas versões criativas.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openCreator()}
            className="ai-btn-glow ai-btn-interactive inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold text-white"
          >
            <Plus className="h-4 w-4" />
            Criar remix
          </button>
        </div>

        {filterPostId && (
          <div className="mt-3 flex items-center justify-between rounded-xl bg-[#eff6ff] px-3 py-2 text-xs text-[#0b3ba8]">
            <span>Filtrando remixes derivados de uma publicação específica.</span>
            <button
              type="button"
              onClick={() => setFilterPostId("")}
              className="cursor-pointer font-bold underline"
            >
              Ver todos
            </button>
          </div>
        )}
      </div>

      {/* Lista de remixes */}
      {loading ? (
        <div className={`rounded-3xl border p-8 text-center text-xs text-[#64748b] ${cardCls}`}>
          Carregando remixes da comunidade...
        </div>
      ) : remixes.length === 0 ? (
        <div className={`rounded-3xl border border-dashed p-10 text-center ${cardCls}`}>
          <Repeat2 className="mx-auto h-8 w-8 text-[#93c5fd]" />
          <p className="mt-2 font-display text-sm font-bold">
            Nenhum remix criado ainda.
          </p>
          <p className="mt-1 text-xs text-[#64748b]">
            Escolha qualquer publicação da comunidade para criar uma nova versão com créditos automáticos.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {remixes.map((remix) => (
            <article key={remix.id} className={`ai-float-card overflow-hidden rounded-3xl border shadow-xs ${cardCls}`}>
              <div className="border-b border-[#dbe6f5] bg-[#eff6ff] px-4 py-2 text-[11px] text-[#081120] dark:border-slate-800 dark:bg-blue-950/35 dark:text-slate-200">
                <p className="font-bold text-[#0b3ba8] dark:text-[#93c5fd]">
                  Remix de{" "}
                  <button
                    type="button"
                    onClick={() => onOpenProfile(remix.authorId)}
                    className="cursor-pointer underline"
                  >
                    @{remix.authorHandle}
                  </button>{" "}
                  · Crédito original:{" "}
                  <button
                    type="button"
                    onClick={() => onOpenProfile(remix.originalAuthorId)}
                    className="cursor-pointer underline"
                  >
                    @{remix.originalAuthorHandle}
                  </button>
                </p>
              </div>

              {remix.mediaUrl && (
                remix.mediaType === "video" ? (
                  <video src={remix.mediaUrl} controls className="max-h-60 w-full bg-black object-cover" />
                ) : (
                  <img
                    src={remix.mediaUrl}
                    alt={remix.title}
                    referrerPolicy="no-referrer"
                    className="max-h-60 w-full object-cover"
                  />
                )
              )}

              <div className="space-y-2.5 p-4">
                <h3 className="font-display text-base font-extrabold">{remix.title}</h3>
                {remix.description && <p className="text-xs text-[#475569] dark:text-slate-300">{remix.description}</p>}
                {remix.customText && (
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{remix.customText}</p>
                )}

                <TranslationControl
                  text={[remix.title, remix.description, remix.customText].filter(Boolean).join("\n\n")}
                  darkMode={darkMode}
                  compact
                />

                {/* Prévia da publicação original */}
                <div className={`rounded-2xl border p-3 text-xs ${darkMode ? "border-slate-700 bg-slate-900" : "border-[#dbe6f5] bg-[#f8fbff]"}`}>
                  <p className="font-bold text-[#0b3ba8] dark:text-[#93c5fd]">
                    Original: {remix.originalPostTitle}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[#64748b] dark:text-slate-400">
                    {remix.originalPostDescription}
                  </p>
                  <button
                    type="button"
                    onClick={() => setFilterPostId(remix.originalPostId)}
                    className="mt-1.5 cursor-pointer text-[11px] font-bold text-[#0b3ba8] hover:underline"
                  >
                    Ver outros remixes desta publicação
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => void handleLike(remix.id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                      remix.likes.includes(activeActorId)
                        ? "bg-[#dfeefd] text-[#0b3ba8]"
                        : "bg-[#f4f8fd] text-[#081120] hover:bg-[#dfeefd]"
                    }`}
                  >
                    <Heart className="h-3.5 w-3.5" /> {remix.likes.length}
                  </button>
                  {(isCreator || remix.authorId === activeActorId) && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(remix.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Excluir remix
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal de criação de remix lado a lado com o original */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Criar Digital Remix"
        >
          <div className={`ai-enter-soft max-h-[90vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-3xl border p-6 shadow-2xl ${cardCls}`}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold">Criar Digital Remix</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="cursor-pointer rounded-full p-1.5 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-12">
              <div className="space-y-2 md:col-span-5">
                <label className="text-xs font-bold">Publicação original</label>
                <select
                  value={targetPost?.id || ""}
                  onChange={(e) => {
                    const found = remixablePosts.find((p) => p.id === e.target.value) || null;
                    setTargetPost(found);
                    if (found) setTitle(`Remix: ${found.title}`.slice(0, 80));
                  }}
                  className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3 py-2 text-xs text-[#081120]"
                >
                  {remixablePosts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} (@{p.authorHandle || p.authorName})
                    </option>
                  ))}
                </select>
                {targetPost && (
                  <div className="space-y-2 rounded-2xl border border-[#bfdbfe] bg-[#eff6ff] p-3 text-xs text-[#081120]">
                    {targetPost.previewImage && (
                      <img
                        src={targetPost.previewImage}
                        alt={targetPost.title}
                        referrerPolicy="no-referrer"
                        className="h-28 w-full rounded-xl object-cover"
                      />
                    )}
                    <p className="font-bold text-[#0b3ba8]">
                      Crédito automático: @{targetPost.authorHandle || targetPost.authorName}
                    </p>
                    <p className="font-semibold">{targetPost.title}</p>
                    <p className="line-clamp-3 text-[#334155]">{targetPost.description}</p>
                  </div>
                )}
              </div>

              <div className="space-y-3 md:col-span-7">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Título do seu remix"
                  className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3.5 py-2.5 text-sm text-[#081120] outline-none"
                />
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descrição do que você transformou ou adicionou"
                  className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3.5 py-2.5 text-xs text-[#081120] outline-none"
                />
                <textarea
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  rows={4}
                  placeholder="Adicione seus próprios elementos, texto ou versão criativa..."
                  className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3.5 py-2.5 text-sm text-[#081120] outline-none"
                />
                <div className="space-y-1 text-xs">
                  <label className="font-bold">Imagem ou vídeo próprio (opcional)</label>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFilePick(f);
                    }}
                    className="block w-full text-xs"
                  />
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={shareToFeed}
                    onChange={(e) => setShareToFeed(e.target.checked)}
                    className="accent-[#0b3ba8]"
                  />
                  Compartilhar também no feed da comunidade (com créditos ao autor original)
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#dbe6f5] pt-3">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="cursor-pointer rounded-xl border border-[#dbe6f5] px-4 py-2 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleCreateRemix()}
                className="ai-btn-glow cursor-pointer rounded-xl px-5 py-2 text-xs font-bold text-white disabled:opacity-60"
              >
                {submitting ? "Publicando..." : "Publicar remix"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
