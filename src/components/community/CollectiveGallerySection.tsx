import { useCallback, useEffect, useState } from "react";
import {
  Bookmark,
  FolderPlus,
  Heart,
  Image as ImageIcon,
  MessageCircle,
  Plus,
  Search,
  Send,
  Share2,
  Sparkles,
  Star,
  Trash2,
  Video,
  X,
} from "lucide-react";
import type {
  CollectiveGalleryCollection,
  CollectiveGalleryItem,
  UserAchievementUnlock,
} from "../../types/studio";
import { safeFetchJson } from "../../lib/api";
import { ParticleLoader } from "../fx/ParticleLoader";
import { AnimatedCounter } from "../fx/AnimatedCounter";

interface CollectiveGallerySectionProps {
  activeActorId: string;
  canAct: boolean;
  isCreator: boolean;
  darkMode?: boolean;
  onOpenProfile: (userId: string) => void;
  onPromptSignIn: () => void;
  showNotice: (type: "ok" | "error", text: string) => void;
  onAchievement?: (ach: UserAchievementUnlock) => void;
}

const GALLERY_CATEGORIES = [
  "Todas",
  "Arte Digital",
  "Design",
  "Fotografia",
  "Vídeo & Motion",
  "Inteligência Artificial",
  "Ebooks & Capas",
  "Sites & Interfaces",
];

export function CollectiveGallerySection({
  activeActorId,
  canAct,
  isCreator,
  darkMode = false,
  onOpenProfile,
  onPromptSignIn,
  showNotice,
  onAchievement,
}: CollectiveGallerySectionProps) {
  const [items, setItems] = useState<CollectiveGalleryItem[]>([]);
  const [collections, setCollections] = useState<CollectiveGalleryCollection[]>([]);
  const [loading, setLoading] = useState(false);
  const [category, setCategory] = useState("Todas");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCollectionId, setActiveCollectionId] = useState<string>("");
  const [lightboxItem, setLightboxItem] = useState<CollectiveGalleryItem | null>(null);
  const [commentText, setCommentText] = useState("");

  const [publishOpen, setPublishOpen] = useState(false);
  const [pubTitle, setPubTitle] = useState("");
  const [pubDesc, setPubDesc] = useState("");
  const [pubCategory, setPubCategory] = useState("Arte Digital");
  const [pubVisibility, setPubVisibility] = useState<"public" | "followers" | "private">("public");
  const [pubMediaType, setPubMediaType] = useState<"image" | "video">("image");
  const [pubMediaUrl, setPubMediaUrl] = useState("");
  const [pubTags, setPubTags] = useState("");
  const [publishing, setPublishing] = useState(false);

  const [collectionOpen, setCollectionOpen] = useState(false);
  const [colTitle, setColTitle] = useState("");
  const [colDesc, setColDesc] = useState("");

  const actParam = activeActorId ? `&actAsUserId=${encodeURIComponent(activeActorId)}` : "";

  const loadGallery = useCallback(async () => {
    setLoading(true);
    try {
      const res = await safeFetchJson<{
        items: CollectiveGalleryItem[];
        collections: CollectiveGalleryCollection[];
      }>(
        `/api/gallery?category=${encodeURIComponent(category)}&q=${encodeURIComponent(searchQuery)}${actParam}`,
      );
      setItems(res.items || []);
      setCollections(res.collections || []);
      if (lightboxItem) {
        const refreshed = (res.items || []).find((i) => i.id === lightboxItem.id);
        if (refreshed) setLightboxItem(refreshed);
      }
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  }, [category, searchQuery, actParam, lightboxItem?.id]);

  useEffect(() => {
    void loadGallery();
  }, [loadGallery]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith("video/");
    setPubMediaType(isVideo ? "video" : "image");
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPubMediaUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    if (!pubTitle.trim() || !pubMediaUrl) {
      showNotice("error", "Informe o título e envie uma imagem ou vídeo.");
      return;
    }
    setPublishing(true);
    try {
      const res = await safeFetchJson<{
        item: CollectiveGalleryItem;
        achievement?: UserAchievementUnlock | null;
      }>("/api/gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: pubTitle.trim(),
          description: pubDesc.trim(),
          category: pubCategory,
          visibility: pubVisibility,
          mediaType: pubMediaType,
          mediaUrl: pubMediaUrl,
          tags: pubTags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          actAsUserId: activeActorId || undefined,
        }),
      });
      setItems((prev) => [res.item, ...prev]);
      if (res.achievement && onAchievement) onAchievement(res.achievement);
      setPublishOpen(false);
      setPubTitle("");
      setPubDesc("");
      setPubMediaUrl("");
      setPubTags("");
      showNotice("ok", "Obra publicada na Galeria Digital Coletiva!");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao publicar obra.");
    } finally {
      setPublishing(false);
    }
  };

  const handleLike = async (itemId: string) => {
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    try {
      const res = await safeFetchJson<{ item: CollectiveGalleryItem }>(`/api/gallery/${itemId}/like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actAsUserId: activeActorId || undefined }),
      });
      setItems((prev) => prev.map((i) => (i.id === itemId ? res.item : i)));
      if (lightboxItem?.id === itemId) setLightboxItem(res.item);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao curtir.");
    }
  };

  const handleSave = async (itemId: string) => {
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    try {
      const res = await safeFetchJson<{ item: CollectiveGalleryItem }>(`/api/gallery/${itemId}/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actAsUserId: activeActorId || undefined }),
      });
      setItems((prev) => prev.map((i) => (i.id === itemId ? res.item : i)));
      if (lightboxItem?.id === itemId) setLightboxItem(res.item);
      showNotice("ok", res.item.savedBy.includes(activeActorId) ? "Salvo nos favoritos!" : "Removido dos favoritos.");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao salvar.");
    }
  };

  const handleComment = async () => {
    if (!lightboxItem) return;
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    if (!commentText.trim()) return;
    try {
      const res = await safeFetchJson<{ item: CollectiveGalleryItem }>(
        `/api/gallery/${lightboxItem.id}/comment`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: commentText.trim(),
            actAsUserId: activeActorId || undefined,
          }),
        },
      );
      setItems((prev) => prev.map((i) => (i.id === lightboxItem.id ? res.item : i)));
      setLightboxItem(res.item);
      setCommentText("");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao comentar.");
    }
  };

  const handleHighlight = async (itemId: string) => {
    try {
      const res = await safeFetchJson<{ item: CollectiveGalleryItem }>(
        `/api/gallery/${itemId}/highlight`,
        { method: "POST" },
      );
      setItems((prev) => prev.map((i) => (i.id === itemId ? res.item : i)));
      if (lightboxItem?.id === itemId) setLightboxItem(res.item);
      showNotice("ok", res.item.featured ? "Obra destacada!" : "Destaque removido.");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Sem permissão para destacar.");
    }
  };

  const handleDelete = async (itemId: string) => {
    try {
      await safeFetchJson(`/api/gallery/${itemId}?actAsUserId=${encodeURIComponent(activeActorId)}`, {
        method: "DELETE",
      });
      setItems((prev) => prev.filter((i) => i.id !== itemId));
      if (lightboxItem?.id === itemId) setLightboxItem(null);
      showNotice("ok", "Obra removida da galeria.");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao excluir.");
    }
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    if (!colTitle.trim()) return;
    try {
      const res = await safeFetchJson<{ collection: CollectiveGalleryCollection }>(
        "/api/gallery/collections",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: colTitle.trim(),
            description: colDesc.trim(),
            actAsUserId: activeActorId || undefined,
          }),
        },
      );
      setCollections((prev) => [res.collection, ...prev]);
      setCollectionOpen(false);
      setColTitle("");
      setColDesc("");
      showNotice("ok", "Coleção temática criada!");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao criar coleção.");
    }
  };

  const handleToggleCollectionItem = async (collectionId: string, itemId: string) => {
    try {
      const res = await safeFetchJson<{ collection: CollectiveGalleryCollection }>(
        `/api/gallery/collections/${collectionId}/toggle`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ itemId, actAsUserId: activeActorId || undefined }),
        },
      );
      setCollections((prev) => prev.map((c) => (c.id === collectionId ? res.collection : c)));
      showNotice("ok", "Coleção atualizada!");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao atualizar coleção.");
    }
  };

  const handleShare = async (item: CollectiveGalleryItem) => {
    const url = `${window.location.origin}/comunidade?obra=${encodeURIComponent(item.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      showNotice("ok", "Link da obra copiado!");
    } catch {
      showNotice("ok", url);
    }
  };

  const visibleItems = activeCollectionId
    ? items.filter((item) =>
        collections.find((c) => c.id === activeCollectionId)?.itemIds.includes(item.id),
      )
    : items;

  const cardSurface = darkMode
    ? "border-slate-800 bg-[#0b1324] text-slate-100"
    : "border-[#dbe6f5] bg-white text-[#081120]";

  return (
    <div className="ai-enter-soft space-y-5">
      {/* Header */}
      <div className="ai-holo-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#0b3ba8] dark:text-[#93c5fd]">
              <Sparkles className="h-3.5 w-3.5" />
              Exposição comunitária
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#081120] dark:text-white">
              Galeria Digital Coletiva
            </h2>
            <p className="mt-1 text-xs text-[#475569] dark:text-slate-300">
              Compartilhe artes, vídeos, capas e criações organizadas por categorias e coleções temáticas.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => (canAct ? setCollectionOpen(true) : onPromptSignIn())}
              className="ai-btn-interactive inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#bfdbfe] bg-white px-3.5 py-2 text-xs font-bold text-[#0b3ba8] dark:border-slate-700 dark:bg-slate-900 dark:text-[#93c5fd]"
            >
              <FolderPlus className="h-4 w-4" /> Nova coleção
            </button>
            <button
              type="button"
              onClick={() => (canAct ? setPublishOpen(true) : onPromptSignIn())}
              className="ai-btn-interactive inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-4 w-4" /> Publicar criação
            </button>
          </div>
        </div>
      </div>

      {/* Filters & Collections */}
      <div className={`space-y-3 rounded-3xl border p-4 ${cardSurface}`}>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Pesquisar criações por título, autor ou tag..."
            className={`w-full rounded-xl border py-2 pl-9 pr-3 text-xs ${
              darkMode
                ? "border-slate-700 bg-slate-900 text-white placeholder:text-slate-400"
                : "border-[#dbe6f5] bg-[#f8fbff] text-[#081120] placeholder:text-[#64748b]"
            }`}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {GALLERY_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setActiveCollectionId("");
              }}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-[11px] font-bold transition-colors ${
                category === cat && !activeCollectionId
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
        {collections.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-[#e4ebf5] pt-3 dark:border-slate-800">
            <span className="text-[11px] font-bold text-[#64748b]">Coleções:</span>
            {collections.map((col) => (
              <button
                key={col.id}
                type="button"
                onClick={() =>
                  setActiveCollectionId((prev) => (prev === col.id ? "" : col.id))
                }
                className={`cursor-pointer rounded-xl border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  activeCollectionId === col.id
                    ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                    : darkMode
                    ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                    : "border-[#dbe6f5] text-[#334155] hover:bg-[#f4f8fd]"
                }`}
              >
                {col.title} ({col.itemIds.length})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="flex justify-center py-12">
          <ParticleLoader label="Carregando galeria..." />
        </div>
      ) : visibleItems.length === 0 ? (
        <div className={`rounded-3xl border border-dashed p-10 text-center text-xs ${cardSurface}`}>
          Nenhuma criação publicada neste filtro ainda. Seja o primeiro a expor sua arte!
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((item) => {
            const liked = Boolean(activeActorId && item.likes.includes(activeActorId));
            const saved = Boolean(activeActorId && item.savedBy.includes(activeActorId));
            return (
              <article
                key={item.id}
                className={`ai-float-card group overflow-hidden rounded-3xl border ${cardSurface}`}
              >
                <button
                  type="button"
                  onClick={() => setLightboxItem(item)}
                  className="relative block aspect-[4/3] w-full cursor-pointer overflow-hidden bg-[#081120]"
                >
                  {item.mediaType === "video" ? (
                    <video
                      src={item.mediaUrl}
                      muted
                      playsInline
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <img
                      src={item.mediaUrl}
                      alt={item.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-[#081120]/85 via-[#081120]/30 to-transparent p-3 text-white">
                    <span className="text-[10px] font-bold uppercase tracking-wider">
                      {item.category}
                    </span>
                    {item.mediaType === "video" ? (
                      <Video className="h-4 w-4 text-[#93c5fd]" />
                    ) : (
                      <ImageIcon className="h-4 w-4 text-[#93c5fd]" />
                    )}
                  </div>
                  {item.featured && (
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-xl bg-[#0b3ba8] px-2 py-1 text-[10px] font-bold text-white shadow">
                      <Star className="h-3 w-3 fill-white" /> Destaque
                    </span>
                  )}
                </button>
                <div className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-sm font-extrabold">{item.title}</h3>
                      <button
                        type="button"
                        onClick={() => onOpenProfile(item.authorId)}
                        className="cursor-pointer text-[11px] font-semibold text-[#0b3ba8] hover:underline dark:text-[#93c5fd]"
                      >
                        @{item.authorHandle}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-xs">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void handleLike(item.id)}
                        className={`ai-icon-hover inline-flex cursor-pointer items-center gap-1 font-bold ${
                          liked ? "text-[#0b3ba8] dark:text-[#60a5fa]" : "text-[#64748b]"
                        }`}
                      >
                        <Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} />
                        <AnimatedCounter value={item.likes.length} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setLightboxItem(item)}
                        className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#64748b] hover:text-[#0b3ba8]"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <AnimatedCounter value={item.comments.length} />
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleSave(item.id)}
                        aria-label="Salvar nos favoritos"
                        className={`cursor-pointer rounded-lg p-1.5 ${
                          saved ? "text-[#0b3ba8] dark:text-[#60a5fa]" : "text-[#64748b] hover:bg-[#f1f6fd]"
                        }`}
                      >
                        <Bookmark className={`h-4 w-4 ${saved ? "fill-current" : ""}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleShare(item)}
                        aria-label="Compartilhar obra"
                        className="cursor-pointer rounded-lg p-1.5 text-[#64748b] hover:bg-[#f1f6fd] hover:text-[#0b3ba8]"
                      >
                        <Share2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060b16]/85 p-3 backdrop-blur-md sm:p-6"
          role="dialog"
          aria-modal="true"
        >
          <div className="ai-enter-soft relative grid max-h-[92dvh] w-full max-w-5xl overflow-hidden rounded-3xl border border-[#3b82f6]/35 bg-white text-[#081120] shadow-2xl dark:bg-[#0b1324] dark:text-white lg:grid-cols-12">
            <button
              type="button"
              onClick={() => setLightboxItem(null)}
              aria-label="Fechar visualização"
              className="absolute right-3 top-3 z-20 cursor-pointer rounded-full bg-[#081120]/70 p-2 text-white hover:bg-[#0b3ba8]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex max-h-[55dvh] items-center justify-center bg-[#060b16] lg:col-span-7 lg:max-h-[92dvh]">
              {lightboxItem.mediaType === "video" ? (
                <video src={lightboxItem.mediaUrl} controls autoPlay className="max-h-full max-w-full" />
              ) : (
                <img src={lightboxItem.mediaUrl} alt={lightboxItem.title} className="max-h-full max-w-full object-contain" />
              )}
            </div>
            <div className="flex max-h-[40dvh] flex-col p-5 lg:col-span-5 lg:max-h-[92dvh]">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#0b3ba8] dark:text-[#93c5fd]">
                  {lightboxItem.category} · {lightboxItem.visibility === "public" ? "Pública" : lightboxItem.visibility === "followers" ? "Seguidores" : "Privada"}
                </p>
                <h3 className="mt-1 font-display text-lg font-extrabold">{lightboxItem.title}</h3>
                <button
                  type="button"
                  onClick={() => {
                    const id = lightboxItem.authorId;
                    setLightboxItem(null);
                    onOpenProfile(id);
                  }}
                  className="mt-0.5 cursor-pointer text-xs font-bold text-[#0b3ba8] hover:underline dark:text-[#60a5fa]"
                >
                  {lightboxItem.authorName} (@{lightboxItem.authorHandle})
                </button>
                {lightboxItem.description && (
                  <p className="mt-2 text-xs leading-relaxed text-[#475569] dark:text-slate-300">
                    {lightboxItem.description}
                  </p>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 border-y border-[#e4ebf5] py-2.5 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => void handleLike(lightboxItem.id)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#eff6ff] px-3 py-1.5 text-xs font-bold text-[#0b3ba8]"
                >
                  <Heart className="h-3.5 w-3.5" /> {lightboxItem.likes.length}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSave(lightboxItem.id)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#dbe6f5] px-3 py-1.5 text-xs font-semibold"
                >
                  <Bookmark className="h-3.5 w-3.5" /> Salvar
                </button>
                {isCreator && (
                  <button
                    type="button"
                    onClick={() => void handleHighlight(lightboxItem.id)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#0b3ba8] px-3 py-1.5 text-xs font-bold text-[#0b3ba8]"
                  >
                    <Star className="h-3.5 w-3.5" /> {lightboxItem.featured ? "Remover destaque" : "Destacar"}
                  </button>
                )}
                {(isCreator || lightboxItem.authorId === activeActorId) && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(lightboxItem.id)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#cbdcf2] px-2.5 py-1.5 text-xs font-semibold text-[#475569]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {collections.some((c) => c.ownerId === activeActorId || isCreator) && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase text-[#64748b]">Adicionar à coleção:</span>
                  {collections
                    .filter((c) => c.ownerId === activeActorId || isCreator)
                    .map((c) => {
                      const inCol = c.itemIds.includes(lightboxItem.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => void handleToggleCollectionItem(c.id, lightboxItem.id)}
                          className={`cursor-pointer rounded-lg px-2 py-1 text-[10px] font-bold ${
                            inCol ? "bg-[#0b3ba8] text-white" : "bg-[#f1f6fd] text-[#0b3ba8]"
                          }`}
                        >
                          {inCol ? "✓ " : "+ "}{c.title}
                        </button>
                      );
                    })}
                </div>
              )}

              <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-1">
                {lightboxItem.comments.map((c) => (
                  <div key={c.id} className="rounded-xl bg-[#f4f8fd] p-2.5 text-xs dark:bg-slate-900">
                    <p className="font-bold">{c.authorName}</p>
                    <p className="mt-0.5 text-[#334155] dark:text-slate-300">{c.text}</p>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void handleComment()}
                  placeholder="Escreva um comentário..."
                  className="flex-1 rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => void handleComment()}
                  className="ai-btn-interactive cursor-pointer rounded-xl bg-[#0b3ba8] px-3.5 py-2 text-white"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Publish Modal */}
      {publishOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060b16]/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handlePublish}
            className="ai-enter-soft relative w-full max-w-lg space-y-3 rounded-3xl border border-[#bfdbfe] bg-white p-6 text-[#081120] shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setPublishOpen(false)}
              className="absolute right-4 top-4 cursor-pointer rounded-xl p-1 text-[#64748b] hover:bg-[#f4f8fd]"
            >
              <X className="h-4 w-4" />
            </button>
            <h3 className="font-display text-lg font-extrabold">Publicar na Galeria Coletiva</h3>
            <input
              type="text"
              required
              value={pubTitle}
              onChange={(e) => setPubTitle(e.target.value)}
              placeholder="Título da criação"
              className="w-full rounded-xl border border-[#dbe6f5] px-3.5 py-2.5 text-sm"
            />
            <textarea
              value={pubDesc}
              onChange={(e) => setPubDesc(e.target.value)}
              rows={2}
              placeholder="Conte como foi criada ou qual ferramenta usou..."
              className="w-full rounded-xl border border-[#dbe6f5] px-3.5 py-2.5 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={pubCategory}
                onChange={(e) => setPubCategory(e.target.value)}
                className="rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs font-semibold"
              >
                {GALLERY_CATEGORIES.filter((c) => c !== "Todas").map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={pubVisibility}
                onChange={(e) => setPubVisibility(e.target.value as "public" | "followers" | "private")}
                className="rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs font-semibold"
              >
                <option value="public">Visibilidade: Pública</option>
                <option value="followers">Apenas seguidores</option>
                <option value="private">Privada (só eu)</option>
              </select>
            </div>
            <input
              type="text"
              value={pubTags}
              onChange={(e) => setPubTags(e.target.value)}
              placeholder="Tags separadas por vírgula (ex: logo, 3d, futurista)"
              className="w-full rounded-xl border border-[#dbe6f5] px-3.5 py-2 text-xs"
            />
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#93c5fd] bg-[#f4f8fd] p-4 text-center text-xs font-semibold text-[#0b3ba8]">
              <input type="file" accept="image/*,video/*" onChange={handleFileChange} className="hidden" />
              {pubMediaUrl ? "Mídia selecionada ✓ (clique para trocar)" : "Clique para enviar imagem ou vídeo"}
            </label>
            <button
              type="submit"
              disabled={publishing}
              className="ai-btn-interactive w-full cursor-pointer rounded-xl bg-[#0b3ba8] py-2.5 text-sm font-bold text-white disabled:opacity-60"
            >
              {publishing ? "Publicando..." : "Publicar obra"}
            </button>
          </form>
        </div>
      )}

      {/* New Collection Modal */}
      {collectionOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060b16]/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreateCollection}
            className="ai-enter-soft relative w-full max-w-md space-y-3 rounded-3xl border border-[#bfdbfe] bg-white p-6 text-[#081120] shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setCollectionOpen(false)}
              className="absolute right-4 top-4 cursor-pointer rounded-xl p-1 text-[#64748b]"
            >
              <X className="h-4 w-4" />
            </button>
            <h3 className="font-display text-lg font-extrabold">Nova Coleção Temática</h3>
            <input
              type="text"
              required
              value={colTitle}
              onChange={(e) => setColTitle(e.target.value)}
              placeholder="Nome da coleção (ex: Capas Futuristas)"
              className="w-full rounded-xl border border-[#dbe6f5] px-3.5 py-2.5 text-sm"
            />
            <textarea
              value={colDesc}
              onChange={(e) => setColDesc(e.target.value)}
              rows={2}
              placeholder="Descrição curta..."
              className="w-full rounded-xl border border-[#dbe6f5] px-3.5 py-2 text-xs"
            />
            <button
              type="submit"
              className="ai-btn-interactive w-full cursor-pointer rounded-xl bg-[#0b3ba8] py-2.5 text-sm font-bold text-white"
            >
              Criar coleção
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
