import { useEffect, useState } from "react";
import {
  Bookmark,
  BookOpen,
  Check,
  Edit3,
  ExternalLink,
  Flag,
  Heart,
  History,
  Link2,
  MessageSquarePlus,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Star,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type { WikiArticle } from "../../types/studio";
import { TranslationControl } from "./TranslationControl";

const WIKI_CATEGORIES = [
  "Todas",
  "Tecnologia & IA",
  "Tutoriais",
  "Design & Artes",
  "Produtividade",
  "Plataforma",
  "Cultura Digital",
  "Dicas Práticas",
  "Outros",
];

interface DigitalWikiSectionProps {
  activeActorId: string;
  canAct: boolean;
  isCreator: boolean;
  darkMode: boolean;
  onOpenProfile: (userId: string) => void;
  onPromptSignIn: () => void;
  showNotice: (kind: "ok" | "error", msg: string) => void;
}

export function DigitalWikiSection({
  activeActorId,
  canAct,
  isCreator,
  darkMode,
  onOpenProfile,
  onPromptSignIn,
  showNotice,
}: DigitalWikiSectionProps) {
  const [articles, setArticles] = useState<WikiArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("Todas");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [editingArticle, setEditingArticle] = useState<WikiArticle | null>(null);
  const [detailTab, setDetailTab] = useState<"article" | "history" | "suggestions">("article");

  // Editor fields
  const [title, setTitle] = useState("");
  const [artCategory, setArtCategory] = useState("Tecnologia & IA");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [referencesText, setReferencesText] = useState("");
  const [relatedIds, setRelatedIds] = useState<string[]>([]);
  const [editNote, setEditNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Suggestion fields
  const [suggestSummary, setSuggestSummary] = useState("");
  const [suggestContent, setSuggestContent] = useState("");

  const fetchArticles = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (category !== "Todas") qs.set("category", category);
      if (search.trim()) qs.set("q", search.trim());
      const res = await fetch(`/api/wiki?${qs.toString()}`);
      if (!res.ok) throw new Error("Falha ao carregar artigos da Wiki.");
      const data = (await res.json()) as { articles?: WikiArticle[] };
      setArticles(data.articles || []);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao carregar Wiki.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchArticles();
  }, [category]);

  const selected = articles.find((a) => a.id === selectedId) || null;
  const featured = articles.filter((a) => a.featured);

  const openCreate = () => {
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    setEditingArticle(null);
    setTitle("");
    setArtCategory("Tecnologia & IA");
    setSummary("");
    setContent("");
    setImageUrl("");
    setReferencesText("");
    setRelatedIds([]);
    setEditNote("Publicação inicial");
    setShowEditor(true);
  };

  const openEdit = (article: WikiArticle) => {
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    setEditingArticle(article);
    setTitle(article.title);
    setArtCategory(article.category);
    setSummary(article.summary);
    setContent(article.content);
    setImageUrl(article.imageUrl || "");
    setReferencesText((article.references || []).join("\n"));
    setRelatedIds(article.relatedArticleIds || []);
    setEditNote("");
    setShowEditor(true);
  };

  const handleImagePick = (file: File) => {
    if (!file.type.startsWith("image/")) {
      showNotice("error", "Selecione uma imagem válida (PNG, JPG ou WebP).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitArticle = async () => {
    if (!title.trim() || !content.trim()) {
      showNotice("error", "Informe título e conteúdo do artigo.");
      return;
    }
    setSubmitting(true);
    try {
      const refs = referencesText
        .split(/\r?\n/)
        .map((r) => r.trim())
        .filter(Boolean);
      const endpoint = editingArticle ? `/api/wiki/${editingArticle.id}` : "/api/wiki";
      const method = editingArticle ? "PUT" : "POST";
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category: artCategory,
          summary: summary.trim() || content.trim().slice(0, 160),
          content: content.trim(),
          imageUrl: imageUrl || undefined,
          references: refs,
          relatedArticleIds: relatedIds,
          editNote: editNote.trim() || (editingArticle ? "Atualização de conteúdo" : "Criação do artigo"),
          actAsUserId: activeActorId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Não foi possível salvar o artigo.");
      showNotice("ok", editingArticle ? "Artigo atualizado com nova versão!" : "Artigo publicado no Digital Wiki!");
      setShowEditor(false);
      await fetchArticles();
      if (data.article?.id) {
        setSelectedId(data.article.id);
        setDetailTab("article");
      }
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao salvar artigo.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAction = async (
    articleId: string,
    action: "like" | "save" | "share" | "report" | "feature",
    body?: Record<string, unknown>
  ) => {
    if (action !== "share" && !canAct) {
      onPromptSignIn();
      return;
    }
    try {
      const res = await fetch(`/api/wiki/${articleId}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actAsUserId: activeActorId, ...(body || {}) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao executar ação.");
      if (action === "share") {
        const link = `${window.location.origin}/#/comunidade`;
        await navigator.clipboard?.writeText(link).catch(() => {});
        showNotice("ok", "Link do artigo copiado para compartilhar!");
      } else if (action === "report") {
        showNotice("ok", "Denúncia registrada para moderação.");
      }
      if (data.article) {
        setArticles((prev) => prev.map((a) => (a.id === articleId ? data.article : a)));
      }
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Falha na ação.");
    }
  };

  const handleRestoreVersion = async (articleId: string, version: number) => {
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    try {
      const res = await fetch(`/api/wiki/${articleId}/restore`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version, actAsUserId: activeActorId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sem permissão para restaurar versão.");
      setArticles((prev) => prev.map((a) => (a.id === articleId ? data.article : a)));
      showNotice("ok", `Versão ${version} restaurada no histórico!`);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao restaurar.");
    }
  };

  const handleSubmitSuggestion = async (articleId: string) => {
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    if (!suggestSummary.trim() || !suggestContent.trim()) {
      showNotice("error", "Descreva a correção sugerida e o texto proposto.");
      return;
    }
    try {
      const res = await fetch(`/api/wiki/${articleId}/suggestions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: suggestSummary.trim(),
          proposedContent: suggestContent.trim(),
          actAsUserId: activeActorId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao enviar sugestão.");
      setArticles((prev) => prev.map((a) => (a.id === articleId ? data.article : a)));
      setSuggestSummary("");
      setSuggestContent("");
      showNotice("ok", "Sugestão de correção enviada para revisão!");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao enviar.");
    }
  };

  const handleReviewSuggestion = async (articleId: string, suggestionId: string, decision: "accepted" | "dismissed") => {
    try {
      const res = await fetch(`/api/wiki/${articleId}/suggestions/${suggestionId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, actAsUserId: activeActorId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao revisar sugestão.");
      setArticles((prev) => prev.map((a) => (a.id === articleId ? data.article : a)));
      showNotice("ok", decision === "accepted" ? "Sugestão aceita e incorporada!" : "Sugestão dispensada.");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao revisar.");
    }
  };

  const handleDeleteArticle = async (articleId: string) => {
    try {
      const res = await fetch(`/api/wiki/${articleId}?actAsUserId=${encodeURIComponent(activeActorId)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sem permissão para excluir.");
      setArticles((prev) => prev.filter((a) => a.id !== articleId));
      setSelectedId(null);
      showNotice("ok", "Artigo excluído.");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao excluir.");
    }
  };

  const canManage = (article: WikiArticle) =>
    isCreator ||
    article.authorId === activeActorId ||
    article.collaborators.some((c) => c.userId === activeActorId);

  const cardCls = darkMode
    ? "border-slate-800 bg-[#0f172a] text-slate-100"
    : "border-[#dbe6f5] bg-white text-[#081120]";

  return (
    <section className="ai-enter-soft space-y-5">
      {/* Header & Search */}
      <div className={`rounded-3xl border p-5 shadow-xs sm:p-6 ${cardCls}`}>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0b3ba8] dark:text-[#93c5fd]">
              Enciclopédia Colaborativa
            </p>
            <h2 className="mt-1 flex items-center gap-2 font-display text-2xl font-extrabold">
              <BookOpen className="h-6 w-6 text-[#0b3ba8] dark:text-[#60a5fa]" />
              Digital Wiki
            </h2>
            <p className="mt-1 text-xs text-[#64748b] dark:text-slate-400">
              Artigos com autoria preservada, histórico de versões, sugestões de correção e links cruzados.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="ai-btn-glow ai-btn-interactive inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold text-white"
          >
            <Plus className="h-4 w-4" />
            Novo artigo
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void fetchArticles()}
              placeholder="Pesquisar artigos, temas ou autores..."
              className={`w-full rounded-xl border py-2.5 pl-9 pr-3 text-xs outline-none focus:border-[#0b3ba8] ${
                darkMode
                  ? "border-slate-700 bg-slate-900 text-white"
                  : "border-[#dbe6f5] bg-[#f8fbff] text-[#081120]"
              }`}
            />
          </div>
          <button
            type="button"
            onClick={() => void fetchArticles()}
            className="cursor-pointer rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-4 py-2 text-xs font-bold text-[#0b3ba8] hover:bg-[#dfeefd]"
          >
            Buscar
          </button>
        </div>

        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {WIKI_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-[11px] font-bold transition-colors ${
                category === cat
                  ? "bg-[#0b3ba8] text-white"
                  : darkMode
                  ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  : "bg-[#f4f8fd] text-[#081120] hover:bg-[#dfeefd]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Destaque */}
      {featured.length > 0 && !selected && (
        <div className="space-y-2.5">
          <h3 className="flex items-center gap-1.5 font-display text-sm font-extrabold">
            <Star className="h-4 w-4 text-[#0b3ba8]" /> Artigos em destaque
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            {featured.slice(0, 2).map((art) => (
              <button
                key={art.id}
                type="button"
                onClick={() => {
                  setSelectedId(art.id);
                  setDetailTab("article");
                }}
                className={`ai-float-card cursor-pointer rounded-2xl border p-4 text-left ${cardCls}`}
              >
                <p className="text-[11px] font-bold text-[#0b3ba8] dark:text-[#93c5fd]">
                  {art.category} · Destaque
                </p>
                <h4 className="mt-1 font-display text-base font-extrabold">{art.title}</h4>
                <p className="mt-1 line-clamp-2 text-xs text-[#64748b] dark:text-slate-400">
                  {art.summary}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Leitor de artigo selecionado */}
      {selected ? (
        <article className={`rounded-3xl border p-5 shadow-xs sm:p-6 ${cardCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dbe6f5] pb-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="cursor-pointer text-xs font-bold text-[#0b3ba8] hover:underline dark:text-[#93c5fd]"
            >
              ← Voltar para todos os artigos
            </button>
            <div className="flex flex-wrap items-center gap-1.5">
              {canAct && (
                <button
                  type="button"
                  onClick={() => openEdit(selected)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#bfdbfe] px-3 py-1.5 text-[11px] font-bold text-[#0b3ba8] hover:bg-[#eff6ff]"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Editar
                </button>
              )}
              {isCreator && (
                <button
                  type="button"
                  onClick={() => void handleAction(selected.id, "feature")}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#bfdbfe] px-3 py-1.5 text-[11px] font-bold text-[#0b3ba8] hover:bg-[#eff6ff]"
                >
                  <Star className="h-3.5 w-3.5" /> {selected.featured ? "Remover destaque" : "Destacar"}
                </button>
              )}
              {(isCreator || selected.authorId === activeActorId) && (
                <button
                  type="button"
                  onClick={() => void handleDeleteArticle(selected.id)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Excluir
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5 border-b border-[#e4ebf5] pb-3 dark:border-slate-800">
            {(
              [
                { id: "article", label: "Artigo", icon: BookOpen },
                { id: "history", label: `Histórico (${selected.revisions.length})`, icon: History },
                { id: "suggestions", label: `Sugestões (${selected.suggestions.length})`, icon: MessageSquarePlus },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailTab(t.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                    detailTab === t.id
                      ? "bg-[#0b3ba8] text-white"
                      : darkMode
                      ? "bg-slate-800 text-slate-300"
                      : "bg-[#f4f8fd] text-[#081120]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {t.label}
                </button>
              );
            })}
          </div>

          {detailTab === "article" && (
            <div className="mt-5 space-y-4">
              <p className="text-[11px] font-bold text-[#0b3ba8] dark:text-[#93c5fd]">
                {selected.category} · v{selected.revisions.length || 1}
              </p>
              <h3 className="font-display text-2xl font-extrabold">{selected.title}</h3>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748b] dark:text-slate-400">
                <span>
                  Autor original:{" "}
                  <button
                    type="button"
                    onClick={() => onOpenProfile(selected.authorId)}
                    className="cursor-pointer font-bold text-[#0b3ba8] hover:underline dark:text-[#93c5fd]"
                  >
                    @{selected.authorHandle}
                  </button>
                </span>
                {selected.collaborators.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" /> Colaboradores:{" "}
                      {selected.collaborators.map((c) => `@${c.handle}`).join(", ")}
                    </span>
                  </>
                )}
              </div>

              {selected.imageUrl && (
                <img
                  src={selected.imageUrl}
                  alt={selected.title}
                  referrerPolicy="no-referrer"
                  className="max-h-80 w-full rounded-2xl object-cover"
                />
              )}

              <p className="text-sm font-medium text-[#334155] dark:text-slate-300">
                {selected.summary}
              </p>
              <div className="whitespace-pre-wrap text-sm leading-relaxed">
                {selected.content}
              </div>

              <TranslationControl
                text={`${selected.title}\n\n${selected.summary}\n\n${selected.content}`}
                darkMode={darkMode}
                label="Traduzir artigo"
              />

              {selected.references.length > 0 && (
                <div className="space-y-1.5 border-t border-[#e4ebf5] pt-4 dark:border-slate-800">
                  <h4 className="flex items-center gap-1.5 text-xs font-bold text-[#0b3ba8]">
                    <ExternalLink className="h-3.5 w-3.5" /> Links e referências
                  </h4>
                  <ul className="space-y-1 text-xs">
                    {selected.references.map((ref, idx) => (
                      <li key={idx}>
                        {ref.startsWith("http") ? (
                          <a
                            href={ref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="break-all text-[#0b3ba8] hover:underline dark:text-[#93c5fd]"
                          >
                            {ref}
                          </a>
                        ) : (
                          <span>{ref}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {selected.relatedArticleIds.length > 0 && (
                <div className="space-y-1.5 border-t border-[#e4ebf5] pt-4 dark:border-slate-800">
                  <h4 className="flex items-center gap-1.5 text-xs font-bold text-[#0b3ba8]">
                    <Link2 className="h-3.5 w-3.5" /> Artigos relacionados
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {selected.relatedArticleIds.map((rid) => {
                      const target = articles.find((a) => a.id === rid);
                      if (!target) return null;
                      return (
                        <button
                          key={rid}
                          type="button"
                          onClick={() => setSelectedId(rid)}
                          className="cursor-pointer rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-3 py-1.5 text-xs font-bold text-[#0b3ba8] hover:bg-[#dfeefd]"
                        >
                          {target.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-[#e4ebf5] pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => void handleAction(selected.id, "like")}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                    selected.likes.includes(activeActorId)
                      ? "bg-[#dfeefd] text-[#0b3ba8]"
                      : "bg-[#f4f8fd] text-[#081120] hover:bg-[#dfeefd]"
                  }`}
                >
                  <Heart className="h-3.5 w-3.5" /> {selected.likes.length}
                </button>
                <button
                  type="button"
                  onClick={() => void handleAction(selected.id, "save")}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                    selected.savedBy.includes(activeActorId)
                      ? "bg-[#dfeefd] text-[#0b3ba8]"
                      : "bg-[#f4f8fd] text-[#081120] hover:bg-[#dfeefd]"
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" />{" "}
                  {selected.savedBy.includes(activeActorId) ? "Salvo" : "Favoritar"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleAction(selected.id, "share")}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#f4f8fd] px-3 py-1.5 text-xs font-bold text-[#081120] hover:bg-[#dfeefd]"
                >
                  <Share2 className="h-3.5 w-3.5" /> Compartilhar
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleAction(selected.id, "report", {
                      reason: "Informação incorreta ou inadequada",
                    })
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#f4f8fd] px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200"
                >
                  <Flag className="h-3.5 w-3.5" /> Denunciar
                </button>
              </div>
            </div>
          )}

          {detailTab === "history" && (
            <div className="mt-4 space-y-2.5">
              {selected.revisions.map((rev) => (
                <div
                  key={rev.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 text-xs ${
                    darkMode ? "border-slate-700 bg-slate-900" : "border-[#dbe6f5] bg-[#f8fbff]"
                  }`}
                >
                  <div>
                    <p className="font-bold">
                      Versão {rev.version} · {rev.editNote}
                    </p>
                    <p className="text-[#64748b] dark:text-slate-400">
                      Por @{rev.editorHandle} · {new Date(rev.createdAt).toLocaleString("pt-BR")}
                    </p>
                  </div>
                  {canManage(selected) && (
                    <button
                      type="button"
                      onClick={() => void handleRestoreVersion(selected.id, rev.version)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#bfdbfe] bg-white px-3 py-1.5 font-bold text-[#0b3ba8] hover:bg-[#dfeefd]"
                    >
                      <RotateCcw className="h-3 w-3" /> Restaurar
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {detailTab === "suggestions" && (
            <div className="mt-4 space-y-4">
              <div className={`space-y-2.5 rounded-2xl border p-4 ${darkMode ? "border-slate-700 bg-slate-900" : "border-[#dbe6f5] bg-[#f8fbff]"}`}>
                <p className="text-xs font-bold">Propor correção ou atualização</p>
                <input
                  type="text"
                  value={suggestSummary}
                  onChange={(e) => setSuggestSummary(e.target.value)}
                  placeholder="Resumo da correção sugerida"
                  className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120] outline-none"
                />
                <textarea
                  value={suggestContent}
                  onChange={(e) => setSuggestContent(e.target.value)}
                  rows={3}
                  placeholder="Texto completo proposto para o artigo"
                  className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120] outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleSubmitSuggestion(selected.id)}
                  className="cursor-pointer rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white hover:bg-[#1d4ed8]"
                >
                  Enviar sugestão
                </button>
              </div>

              {selected.suggestions.length === 0 ? (
                <p className="text-xs text-[#64748b]">Nenhuma sugestão enviada ainda.</p>
              ) : (
                <div className="space-y-2">
                  {selected.suggestions.map((sug) => (
                    <div
                      key={sug.id}
                      className={`rounded-2xl border p-3.5 text-xs ${
                        darkMode ? "border-slate-700 bg-slate-900" : "border-[#dbe6f5] bg-white"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold">
                          {sug.summary} · @{sug.authorHandle}
                        </p>
                        <span className="font-semibold text-[#0b3ba8]">
                          {sug.status === "accepted"
                            ? "Aceita"
                            : sug.status === "dismissed"
                            ? "Dispensada"
                            : "Pendente"}
                        </span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-[#475569] dark:text-slate-300">
                        {sug.proposedContent}
                      </p>
                      {sug.status === "pending" && canManage(selected) && (
                        <div className="mt-2.5 flex gap-2">
                          <button
                            type="button"
                            onClick={() => void handleReviewSuggestion(selected.id, sug.id, "accepted")}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0b3ba8] px-3 py-1 font-bold text-white"
                          >
                            <Check className="h-3 w-3" /> Aceitar
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReviewSuggestion(selected.id, sug.id, "dismissed")}
                            className="cursor-pointer rounded-lg border border-slate-300 px-3 py-1 font-bold text-slate-600"
                          >
                            Dispensar
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </article>
      ) : loading ? (
        <div className={`rounded-3xl border p-8 text-center text-xs text-[#64748b] ${cardCls}`}>
          Carregando artigos do Digital Wiki...
        </div>
      ) : articles.length === 0 ? (
        <div className={`rounded-3xl border border-dashed p-10 text-center ${cardCls}`}>
          <BookOpen className="mx-auto h-8 w-8 text-[#93c5fd]" />
          <p className="mt-2 font-display text-sm font-bold">
            Nenhum artigo publicado ainda nesta categoria.
          </p>
          <p className="mt-1 text-xs text-[#64748b]">
            Seja o primeiro a contribuir com conhecimento para a comunidade.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {articles.map((art) => (
            <button
              key={art.id}
              type="button"
              onClick={() => {
                setSelectedId(art.id);
                setDetailTab("article");
              }}
              className={`ai-float-card flex cursor-pointer flex-col overflow-hidden rounded-3xl border text-left shadow-xs ${cardCls}`}
            >
              {art.imageUrl && (
                <img
                  src={art.imageUrl}
                  alt={art.title}
                  referrerPolicy="no-referrer"
                  className="h-36 w-full object-cover"
                />
              )}
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <p className="text-[11px] font-bold text-[#0b3ba8] dark:text-[#93c5fd]">
                    {art.category} · v{art.revisions.length || 1}
                  </p>
                  <h3 className="mt-1 font-display text-base font-extrabold">{art.title}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-[#64748b] dark:text-slate-400">
                    {art.summary}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px] text-[#64748b] dark:text-slate-400">
                  <span>@{art.authorHandle}</span>
                  <span>
                    {art.likes.length} curtidas · {art.collaborators.length + 1} autor(es)
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Modal criar/editar artigo */}
      {showEditor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={editingArticle ? "Editar artigo Wiki" : "Novo artigo Wiki"}
        >
          <div className={`ai-enter-soft max-h-[90vh] w-full max-w-2xl space-y-3.5 overflow-y-auto rounded-3xl border p-6 shadow-2xl ${cardCls}`}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold">
                {editingArticle ? "Editar artigo" : "Publicar artigo no Digital Wiki"}
              </h3>
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                className="cursor-pointer rounded-full p-1.5 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título do artigo"
              className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3.5 py-2.5 text-sm text-[#081120] outline-none"
            />
            <select
              value={artCategory}
              onChange={(e) => setArtCategory(e.target.value)}
              className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3.5 py-2.5 text-xs font-semibold text-[#081120] outline-none"
            >
              {WIKI_CATEGORIES.filter((c) => c !== "Todas").map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Resumo curto (opcional)"
              className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3.5 py-2.5 text-xs text-[#081120] outline-none"
            />
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={7}
              placeholder="Conteúdo completo do artigo..."
              className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3.5 py-2.5 text-sm text-[#081120] outline-none"
            />
            <textarea
              value={referencesText}
              onChange={(e) => setReferencesText(e.target.value)}
              rows={2}
              placeholder="Links e referências (um por linha)"
              className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3.5 py-2 text-xs text-[#081120] outline-none"
            />
            <div className="space-y-1 text-xs">
              <label className="font-bold">Imagem de capa (opcional)</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImagePick(f);
                }}
                className="block w-full text-xs"
              />
            </div>

            {articles.filter((a) => a.id !== editingArticle?.id).length > 0 && (
              <div className="space-y-1.5 text-xs">
                <p className="font-bold">Artigos relacionados</p>
                <div className="flex flex-wrap gap-1.5">
                  {articles
                    .filter((a) => a.id !== editingArticle?.id)
                    .map((other) => {
                      const active = relatedIds.includes(other.id);
                      return (
                        <button
                          key={other.id}
                          type="button"
                          onClick={() =>
                            setRelatedIds((prev) =>
                              active ? prev.filter((id) => id !== other.id) : [...prev, other.id]
                            )
                          }
                          className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                            active
                              ? "bg-[#0b3ba8] text-white"
                              : "bg-[#f4f8fd] text-[#081120]"
                          }`}
                        >
                          {other.title}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <input
              type="text"
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              placeholder="Nota desta edição (registrada no histórico)"
              className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3.5 py-2 text-xs text-[#081120] outline-none"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                className="cursor-pointer rounded-xl border border-[#dbe6f5] px-4 py-2 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmitArticle()}
                className="ai-btn-glow cursor-pointer rounded-xl px-5 py-2 text-xs font-bold text-white disabled:opacity-60"
              >
                {submitting ? "Salvando..." : editingArticle ? "Salvar nova versão" : "Publicar artigo"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
