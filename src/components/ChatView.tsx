import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Edit3,
  Loader2,
  MessageSquarePlus,
  PanelLeft,
  Paperclip,
  Play,
  RotateCcw,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import {
  STUDIO_IMAGE_PATHS,
  type ChatConversation,
  type ChatMessage,
} from "../types/studio";
import { BRAND_CONTACT } from "../data/brands";
import { AiScannerOverlay } from "./fx/AiScannerOverlay";

interface ChatViewProps {
  messages: ChatMessage[];
  onMessagesChange: (next: ChatMessage[]) => void;
  initialPrompt?: string;
  onConsumeInitialPrompt?: () => void;
}

const SUGGESTIONS = [
  "Quanto custa uma logo?",
  "Quais são os combos da PH Digital Artes e da PH Prompt?",
  "Fale sobre as 30 coleções de prompts da PH Prompt",
  "Vocês fazem impressão física ou somente digital?",
];

const CHAT_THREADS_KEY = "ia_digital_chat_threads_v1";

function loadSavedThreads(fallbackMessages: ChatMessage[]): ChatConversation[] {
  try {
    const raw = window.localStorage.getItem(CHAT_THREADS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as ChatConversation[];
      }
    }
  } catch {
    // ignore storage parse failure
  }
  const now = new Date().toISOString();
  return [
    {
      id: `conv-${Date.now()}`,
      title: fallbackMessages[0]?.text.slice(0, 38) || "Nova conversa",
      messages: fallbackMessages,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function saveThreads(threads: ChatConversation[]) {
  try {
    const trimmed = threads.slice(0, 40).map((t) => ({
      ...t,
      messages: t.messages.map((m) => ({
        ...m,
        attachmentPreview:
          m.attachmentPreview && m.attachmentPreview.length > 60_000
            ? undefined
            : m.attachmentPreview,
      })),
    }));
    window.localStorage.setItem(CHAT_THREADS_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore quota errors
  }
}

const INLINE_TOKEN_REGEX =
  /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|\+55\s*21\s*98637-7749|https?:\/\/[^\s)]+)/g;

function renderInline(text: string): ReactNode[] {
  const parts = text.split(INLINE_TOKEN_REGEX);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      const inner = part.slice(2, -2);
      if (/^\+55\s*21\s*98637-7749$/.test(inner)) {
        return (
          <a
            key={idx}
            href={`https://wa.me/${BRAND_CONTACT.whatsappNumber}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[var(--ai-cyan)] underline decoration-[var(--ai-cyan)]/50 underline-offset-2 hover:opacity-80"
          >
            {inner}
          </a>
        );
      }
      return (
        <strong key={idx} className="font-semibold text-[var(--foreground)]">
          {inner}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (/^\+55\s*21\s*98637-7749$/.test(part)) {
      return (
        <a
          key={idx}
          href={`https://wa.me/${BRAND_CONTACT.whatsappNumber}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[var(--ai-cyan)] underline decoration-[var(--ai-cyan)]/50 underline-offset-2 hover:opacity-80"
        >
          {part}
        </a>
      );
    }
    if (/^https?:\/\/[^\s)]+$/.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[var(--ai-cyan)] underline underline-offset-2 hover:opacity-80"
        >
          {part}
        </a>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function renderFormattedMessage(text: string): ReactNode {
  const blocks = text.trim().split(/\n{2,}/);
  return (
    <div className="space-y-2.5">
      {blocks.map((block, blockIdx) => {
        const lines = block.split("\n");
        const isList = lines.every((l) => /^\s*(?:•|-|\*|\d+\.)\s+/.test(l) || !l.trim());
        const hasSomeBullets = lines.some((l) => /^\s*(?:•|-|\*)\s+/.test(l));

        if (isList || hasSomeBullets) {
          return (
            <div key={blockIdx} className="space-y-1.5">
              {lines.map((line, lineIdx) => {
                const bulletMatch = line.match(/^\s*(?:•|-|\*)\s+(.*)$/);
                if (bulletMatch) {
                  return (
                    <div key={lineIdx} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ai-cyan)]"
                      />
                      <span className="flex-1 leading-relaxed">
                        {renderInline(bulletMatch[1])}
                      </span>
                    </div>
                  );
                }
                if (!line.trim()) return null;
                return (
                  <p key={lineIdx} className="leading-relaxed">
                    {renderInline(line)}
                  </p>
                );
              })}
            </div>
          );
        }

        return (
          <p key={blockIdx} className="leading-relaxed">
            {lines.map((line, lineIdx) => (
              <Fragment key={lineIdx}>
                {lineIdx > 0 && <br />}
                {renderInline(line)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

export function ChatView({
  messages,
  onMessagesChange,
  initialPrompt,
  onConsumeInitialPrompt,
}: ChatViewProps) {
  const [conversations, setConversations] = useState<ChatConversation[]>(() =>
    loadSavedThreads(messages),
  );
  const [activeConvId, setActiveConvId] = useState<string>(() => loadSavedThreads(messages)[0].id);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const [input, setInput] = useState("");
  const [attachedFile, setAttachedFile] = useState<{
    name: string;
    contentText?: string;
    imageDataUrl?: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const consumedPromptRef = useRef("");

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeConvId) || conversations[0],
    [conversations, activeConvId],
  );

  // Keep active conversation synced with outer messages state
  const updateActiveMessages = (nextMsgs: ChatMessage[], autoTitleFromText?: string) => {
    const now = new Date().toISOString();
    onMessagesChange(nextMsgs);
    setConversations((prev) => {
      const next = prev.map((c) => {
        if (c.id !== activeConv.id) return c;
        const shouldRename =
          autoTitleFromText &&
          (c.title === "Nova conversa" || c.messages.length === 0);
        return {
          ...c,
          title: shouldRename ? autoTitleFromText.slice(0, 42) : c.title,
          messages: nextMsgs,
          updatedAt: now,
        };
      });
      saveThreads(next);
      return next;
    });
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (initialPrompt && initialPrompt !== consumedPromptRef.current) {
      consumedPromptRef.current = initialPrompt;
      onConsumeInitialPrompt?.();
      void sendMessage(initialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const handleSelectConversation = (conv: ChatConversation) => {
    setActiveConvId(conv.id);
    onMessagesChange(conv.messages);
    setSidebarOpen(false);
    setError("");
  };

  const handleNewConversation = () => {
    const now = new Date().toISOString();
    const created: ChatConversation = {
      id: `conv-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      title: "Nova conversa",
      messages: [],
      createdAt: now,
      updatedAt: now,
    };
    const next = [created, ...conversations];
    setConversations(next);
    saveThreads(next);
    setActiveConvId(created.id);
    onMessagesChange([]);
    setError("");
    setSidebarOpen(false);
  };

  const handleRenameConversation = (id: string) => {
    const clean = editingTitle.trim().slice(0, 60);
    if (!clean) {
      setEditingConvId(null);
      return;
    }
    const next = conversations.map((c) => (c.id === id ? { ...c, title: clean } : c));
    setConversations(next);
    saveThreads(next);
    setEditingConvId(null);
  };

  const handleDeleteConversation = (id: string) => {
    const remaining = conversations.filter((c) => c.id !== id);
    if (remaining.length === 0) {
      const fresh: ChatConversation = {
        id: `conv-${Date.now()}`,
        title: "Nova conversa",
        messages: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setConversations([fresh]);
      saveThreads([fresh]);
      setActiveConvId(fresh.id);
      onMessagesChange([]);
      return;
    }
    setConversations(remaining);
    saveThreads(remaining);
    if (activeConvId === id) {
      setActiveConvId(remaining[0].id);
      onMessagesChange(remaining[0].messages);
    }
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(""), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError("Arquivo muito grande. Selecione arquivos de até 4 MB.");
      return;
    }
    try {
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onload = () => {
          setAttachedFile({
            name: file.name,
            imageDataUrl: String(reader.result || ""),
          });
        };
        reader.readAsDataURL(file);
      } else {
        const txt = await file.text();
        setAttachedFile({
          name: file.name,
          contentText: txt.slice(0, 6000),
        });
      }
    } catch {
      setError("Não foi possível ler o arquivo selecionado.");
    }
  };

  const runStreamRequest = async (
    historyToSend: ChatMessage[],
    autoTitle?: string,
    attachmentPayload?: { name: string; contentText?: string; imageDataUrl?: string } | null,
  ) => {
    setLoading(true);
    setError("");

    const botId = `m-${Date.now()}-a`;
    const createdAt = new Date().toISOString();

    try {
      const resp = await fetch("/api/ai/chat?stream=1", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          messages: historyToSend,
          attachment: attachmentPayload || undefined,
        }),
      });

      if (!resp.ok || !resp.body) {
        let message = "Não foi possível responder agora.";
        try {
          const data = await resp.json();
          if (data?.error) message = data.error;
        } catch {
          // ignore
        }
        throw new Error(message);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const chunk of events) {
          const line = chunk.split("\n").find((l) => l.startsWith("data: "));
          if (!line) continue;
          let payload: { delta?: string; error?: string; done?: boolean } | null = null;
          try {
            payload = JSON.parse(line.slice(6)) as {
              delta?: string;
              error?: string;
              done?: boolean;
            };
          } catch {
            continue;
          }
          if (payload?.error) {
            throw new Error(payload.error);
          }
          if (payload?.delta) {
            accumulated += payload.delta;
            updateActiveMessages(
              [
                ...historyToSend,
                { id: botId, role: "assistant", text: accumulated, createdAt },
              ],
              autoTitle,
            );
          }
        }
      }

      if (!accumulated) {
        updateActiveMessages(
          [
            ...historyToSend,
            {
              id: botId,
              role: "assistant",
              text: "Não consegui gerar uma resposta agora. Tente enviar novamente.",
              createdAt,
            },
          ],
          autoTitle,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao conectar com o atendimento.");
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if ((!trimmed && !attachedFile) || loading) return;

    const effectiveText = trimmed || `Analise o arquivo enviado: ${attachedFile?.name}`;
    const currentAttach = attachedFile;

    const userMsg: ChatMessage = {
      id: `m-${Date.now()}-u`,
      role: "user",
      text: currentAttach?.contentText
        ? `${effectiveText}\n\n[Conteúdo de ${currentAttach.name}]\n${currentAttach.contentText.slice(0, 1500)}`
        : effectiveText,
      attachmentName: currentAttach?.name,
      attachmentPreview: currentAttach?.imageDataUrl,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    updateActiveMessages(nextHistory, effectiveText);
    setInput("");
    setAttachedFile(null);

    await runStreamRequest(nextHistory, effectiveText, currentAttach);
  };

  const handleRegenerateLast = async () => {
    if (loading || messages.length === 0) return;
    const lastIdx = messages.length - 1;
    const trimmedHistory =
      messages[lastIdx].role === "assistant" ? messages.slice(0, lastIdx) : messages;
    if (trimmedHistory.length === 0) return;
    updateActiveMessages(trimmedHistory);
    await runStreamRequest(trimmedHistory);
  };

  const handleContinueLast = async () => {
    if (loading || messages.length === 0) return;
    const contMsg: ChatMessage = {
      id: `m-${Date.now()}-u`,
      role: "user",
      text: "Continue e aprofunde a resposta anterior com os próximos detalhes práticos.",
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...messages, contMsg];
    updateActiveMessages(nextHistory);
    await runStreamRequest(nextHistory);
  };

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.text.toLowerCase().includes(q)),
    );
  }, [conversations, searchQuery]);

  return (
    <div className="ai-grid min-h-[78vh]">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              title="Histórico de conversas"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:border-[var(--ai-cyan)] lg:hidden"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
            <div className="ai-orbit-ring relative rounded-2xl p-[2px]">
              <img
                src={STUDIO_IMAGE_PATHS.mascot}
                alt="Assistente Oficial I.A DO DIGITAL"
                referrerPolicy="no-referrer"
                className="h-12 w-12 rounded-[14px] bg-white object-contain p-0.5"
              />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-[var(--foreground)]">
                Central da <span className="brand-gradient-text">I.A Oficial</span>
              </h1>
              <p className="font-mono-tech text-xs text-[var(--muted-foreground)]">
                PH DIGITAL ARTES · PH PROMPT · Assistente Comercial e Técnico
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleNewConversation}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#0b3ba8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#092f87]"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              Nova Conversa
            </button>
            <a
              href={`https://wa.me/${BRAND_CONTACT.whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-3.5 py-1.5 text-xs font-medium text-[var(--foreground)] hover:border-[var(--ai-cyan)]"
            >
              WhatsApp
              <ArrowUpRight className="h-3.5 w-3.5 text-[var(--ai-cyan)]" />
            </a>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => updateActiveMessages([])}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-3.5 py-1.5 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Limpar
              </button>
            )}
          </div>
        </div>

        <div className="mt-6 grid gap-5 lg:grid-cols-12">
          {/* Sidebar Histórico de Conversas */}
          <aside
            className={`${
              sidebarOpen ? "block" : "hidden"
            } rounded-3xl border border-[var(--border)] bg-[var(--card)] p-4 lg:col-span-4 lg:block`}
          >
            <div className="flex items-center justify-between gap-2 pb-3">
              <p className="font-display text-sm font-bold text-[var(--foreground)]">
                Conversas ({conversations.length})
              </p>
              <button
                type="button"
                onClick={handleNewConversation}
                className="cursor-pointer text-xs font-semibold text-[#0b3ba8] hover:underline dark:text-[#60a5fa]"
              >
                + Nova
              </button>
            </div>

            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--muted-foreground)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Pesquisar conversas..."
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] py-2 pl-8 pr-3 text-xs text-[var(--foreground)] focus:border-[var(--ai-cyan)] focus:outline-none"
              />
            </div>

            <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
              {filteredConversations.map((conv) => {
                const isSelected = conv.id === activeConv?.id;
                return (
                  <div
                    key={conv.id}
                    className={`group flex items-center justify-between gap-1.5 rounded-2xl border px-3 py-2.5 transition-colors ${
                      isSelected
                        ? "border-[#0b3ba8] bg-[#dfeefd] text-[#081120] dark:bg-blue-950/50 dark:text-white"
                        : "border-transparent bg-[var(--background)] text-[var(--foreground)] hover:border-[var(--border)]"
                    }`}
                  >
                    {editingConvId === conv.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleRenameConversation(conv.id);
                        }}
                        className="flex flex-1 items-center gap-1"
                      >
                        <input
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          autoFocus
                          className="w-full rounded-lg border border-[#0b3ba8] bg-white px-2 py-1 text-xs text-[#081120]"
                        />
                        <button
                          type="submit"
                          className="cursor-pointer rounded bg-[#0b3ba8] px-2 py-1 text-[10px] font-bold text-white"
                        >
                          OK
                        </button>
                      </form>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleSelectConversation(conv)}
                          className="min-w-0 flex-1 cursor-pointer text-left"
                        >
                          <p className="truncate text-xs font-bold">{conv.title}</p>
                          <p className="truncate text-[10px] text-[var(--muted-foreground)]">
                            {conv.messages.length} mensagens
                          </p>
                        </button>
                        <div className="flex shrink-0 items-center gap-1 opacity-70 group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingConvId(conv.id);
                              setEditingTitle(conv.title);
                            }}
                            title="Renomear conversa"
                            className="cursor-pointer rounded p-1 hover:bg-white/60 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteConversation(conv.id)}
                            title="Excluir conversa"
                            className="cursor-pointer rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
              {filteredConversations.length === 0 && (
                <p className="py-4 text-center text-xs text-[var(--muted-foreground)]">
                  Nenhuma conversa encontrada.
                </p>
              )}
            </div>
          </aside>

          {/* Área de Conversa Principal */}
          <div className="ai-glass flex min-h-[520px] flex-col justify-between overflow-hidden rounded-3xl border shadow-2xl shadow-blue-950/10 lg:col-span-8">
            <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                  <div className="overflow-hidden rounded-3xl border border-[var(--border)] bg-white p-2 shadow-md">
                    <img
                      src={STUDIO_IMAGE_PATHS.robotCenterpiece}
                      alt="Mascote I.A DO DIGITAL"
                      referrerPolicy="no-referrer"
                      className="h-24 w-24 object-contain sm:h-28 sm:w-28"
                    />
                  </div>
                  <h2 className="mt-4 font-display text-xl font-bold text-[var(--foreground)]">
                    Olá! Sou a I.A DO DIGITAL
                  </h2>
                  <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--muted-foreground)]">
                    Tire dúvidas comerciais sobre serviços da <strong>PH DIGITAL ARTES</strong>, coleções e combos da <strong>PH PROMPT</strong>, ou peça ajuda técnica e criativa.
                  </p>
                  <div className="mt-6 grid w-full max-w-xl gap-2.5 sm:grid-cols-2">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => void sendMessage(s)}
                        className="ai-card-glow cursor-pointer rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-3 text-left text-xs font-medium text-[var(--foreground)]"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const isLastAssistant =
                    msg.role === "assistant" && idx === messages.length - 1;
                  return msg.role === "user" ? (
                    <div key={msg.id} className="flex justify-end">
                      <div className="ai-btn-glow max-w-[82%] space-y-2 rounded-2xl rounded-tr-sm px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap text-white">
                        {msg.attachmentPreview && (
                          <img
                            src={msg.attachmentPreview}
                            alt={msg.attachmentName || "Anexo"}
                            className="max-h-44 rounded-xl object-contain"
                          />
                        )}
                        {msg.attachmentName && !msg.attachmentPreview && (
                          <span className="inline-block rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-semibold">
                            Anexo: {msg.attachmentName}
                          </span>
                        )}
                        <p>{msg.text}</p>
                      </div>
                    </div>
                  ) : (
                    <div key={msg.id} className="group flex items-start justify-start gap-2.5">
                      <img
                        src={STUDIO_IMAGE_PATHS.mascot}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="mt-0.5 h-7 w-7 shrink-0 rounded-xl border border-[var(--glass-border)] bg-white object-contain p-0.5"
                      />
                      <div className="max-w-[85%] space-y-1.5">
                        <div className="rounded-2xl rounded-tl-sm border border-[var(--border)] bg-[var(--card)] px-4 py-3.5 text-sm text-[var(--foreground)]">
                          {renderFormattedMessage(msg.text)}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 px-1">
                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(msg.id, msg.text)}
                            className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-[var(--muted-foreground)] transition-opacity hover:text-[var(--ai-cyan)]"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-400" />
                                Copiado
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Copiar
                              </>
                            )}
                          </button>

                          {isLastAssistant && !loading && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleRegenerateLast()}
                                className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-[var(--muted-foreground)] hover:text-[var(--ai-cyan)]"
                              >
                                <RotateCcw className="h-3 w-3" />
                                Regenerar
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleContinueLast()}
                                className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-[var(--muted-foreground)] hover:text-[var(--ai-cyan)]"
                              >
                                <Play className="h-3 w-3" />
                                Continuar
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {loading && messages[messages.length - 1]?.role !== "assistant" && (
                <div className="max-w-sm">
                  <AiScannerOverlay
                    active
                    label="Analisando sua mensagem..."
                    sublabel="Conectando à inteligência real da plataforma."
                  />
                </div>
              )}

              {error && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  <span>{error}</span>
                  {messages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleRegenerateLast()}
                      className="cursor-pointer font-bold underline"
                    >
                      Tentar novamente
                    </button>
                  )}
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {attachedFile && (
              <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--muted)] px-4 py-2 text-xs">
                <span className="truncate font-semibold text-[var(--foreground)]">
                  Arquivo pronto: {attachedFile.name}
                </span>
                <button
                  type="button"
                  onClick={() => setAttachedFile(null)}
                  className="cursor-pointer text-[var(--muted-foreground)] hover:text-rose-500"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="flex items-center gap-2 border-t border-[var(--border)] bg-[var(--card)]/70 p-3"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.txt,.md,.json,.csv"
                onChange={(e) => void handleAttachFile(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Enviar imagem ou arquivo de texto"
                className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] text-[var(--muted-foreground)] hover:border-[var(--ai-cyan)] hover:text-[var(--foreground)]"
              >
                <Paperclip className="h-4 w-4" />
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Escreva sua dúvida — serviços, valores, combos, prompts ou projetos..."
                className="flex-1 rounded-full border border-[var(--input)] bg-[var(--background)] px-4 py-2.5 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--ai-cyan)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || (!input.trim() && !attachedFile)}
                aria-label="Enviar mensagem"
                className="ai-btn-glow inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-white disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
