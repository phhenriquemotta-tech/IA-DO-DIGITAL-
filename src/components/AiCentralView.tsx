import { useState } from "react";
import {
  BookOpen,
  Calendar,
  Check,
  Copy,
  FileText,
  Film,
  Flame,
  GraduationCap,
  Hash,
  Languages,
  Lightbulb,
  Loader2,
  Megaphone,
  MessageCircle,
  Package,
  Save,
  Sparkles,
  SpellCheck,
  Tag,
  Terminal,
  Wand2,
} from "lucide-react";
import type { AiCentralResult, ChatMessage } from "../types/studio";
import { safeFetchJson } from "../lib/api";
import { ChatView } from "./ChatView";

interface AiCentralViewProps {
  messages: ChatMessage[];
  onMessagesChange: (next: ChatMessage[]) => void;
  initialPrompt?: string;
  onConsumeInitialPrompt?: () => void;
  onSaveResult: (result: AiCentralResult) => void;
}

const AI_QUICK_TOOLS: Array<{
  id: string;
  label: string;
  placeholder: string;
  icon: typeof FileText;
  showBrand: boolean;
  showGoal: boolean;
  goalPlaceholder?: string;
}> = [
  { id: "textos", label: "Gerador de Textos", placeholder: "Ex: Texto de apresentação da minha clínica odontológica...", icon: FileText, showBrand: true, showGoal: true, goalPlaceholder: "Ex: Apresentar serviço, vender no Instagram..." },
  { id: "ideias", label: "Gerador de Ideias", placeholder: "Ex: 10 ideias de conteúdo para cafeteria artesanal...", icon: Lightbulb, showBrand: true, showGoal: true, goalPlaceholder: "Ex: Crescer alcance, gerar vendas, engajar..." },
  { id: "roteiros", label: "Roteiros Rápidos", placeholder: "Ex: Reels de 30s explicando 3 erros no tráfego pago...", icon: Film, showBrand: true, showGoal: true, goalPlaceholder: "Ex: Reter atenção e chamar no WhatsApp..." },
  { id: "historias", label: "Criador de Histórias", placeholder: "Ex: História inspiradora sobre superação e fé...", icon: BookOpen, showBrand: false, showGoal: true, goalPlaceholder: "Ex: Emocionar, ensinar uma lição, entreter..." },
  { id: "legendas", label: "Legendas & Hashtags", placeholder: "Ex: Post de lançamento de coleção de roupas femininas...", icon: Hash, showBrand: true, showGoal: true, goalPlaceholder: "Ex: Gerar comentários, cliques ou vendas..." },
  { id: "anuncios", label: "Anúncios A/B", placeholder: "Ex: Anúncio para entrega de marmitas fitness no bairro...", icon: Megaphone, showBrand: true, showGoal: true, goalPlaceholder: "Ex: Conversão no WhatsApp, tráfego para site..." },
  { id: "slogans", label: "Criador de Slogans", placeholder: "Ex: Slogans curtos para marca de café gourmet...", icon: Sparkles, showBrand: true, showGoal: true, goalPlaceholder: "Ex: Transmitir sofisticação, confiança ou rapidez..." },
  { id: "nomes", label: "Nomes de Marcas", placeholder: "Ex: Nomes modernos para loja de acessórios tecnológicos...", icon: Tag, showBrand: false, showGoal: true, goalPlaceholder: "Ex: Estilo premium, jovem, minimalista ou marcante..." },
  { id: "prompts", label: "Gerador de Prompts", placeholder: "Ex: Prompt para imagem realista de produto em mármore...", icon: Terminal, showBrand: false, showGoal: true, goalPlaceholder: "Ex: Imagem fotorrealista, vídeo, copy ou código..." },
  { id: "resumidor", label: "Resumidor de Textos", placeholder: "Cole aqui o texto longo que deseja resumir em tópicos...", icon: FileText, showBrand: false, showGoal: false },
  { id: "tradutor", label: "Tradutor IA", placeholder: "Cole o texto que deseja traduzir preservando o tom...", icon: Languages, showBrand: false, showGoal: false },
  { id: "corretor", label: "Corretor & Revisor", placeholder: "Cole o texto para correção ortográfica e fluidez...", icon: SpellCheck, showBrand: false, showGoal: false },
  { id: "organizador", label: "Organizador de Anotações", placeholder: "Cole anotações soltas de reunião ou ideias misturadas...", icon: Wand2, showBrand: false, showGoal: false },
  { id: "estudos", label: "Assistente de Estudos", placeholder: "Ex: Resuma Lei de Diretrizes e Bases com flashcards...", icon: GraduationCap, showBrand: false, showGoal: false },
  { id: "descricoes", label: "Descrição de Produtos", placeholder: "Ex: Fone Bluetooth com cancelamento de ruído e 40h bateria...", icon: Package, showBrand: true, showGoal: true, goalPlaceholder: "Ex: Destacar benefícios e quebrar objeções..." },
  { id: "ctas", label: "Chamadas (CTAs)", placeholder: "Ex: CTAs para chamar cliente para atendimento no WhatsApp...", icon: Flame, showBrand: true, showGoal: true, goalPlaceholder: "Ex: Levar para checkout, direct ou agendamento..." },
  { id: "planejador", label: "Planejador de Conteúdo", placeholder: "Ex: Plano semanal de postagens para corretor de imóveis...", icon: Calendar, showBrand: true, showGoal: true, goalPlaceholder: "Ex: Gerar autoridade, leads ou recorrência..." },
];

export function AiCentralView({
  messages,
  onMessagesChange,
  initialPrompt,
  onConsumeInitialPrompt,
  onSaveResult,
}: AiCentralViewProps) {
  const [mode, setMode] = useState<"chat" | "tools">("chat");
  const [selectedToolId, setSelectedToolId] = useState<string>(AI_QUICK_TOOLS[0].id);
  const [input, setInput] = useState("");
  const [brandName, setBrandName] = useState("");
  const [goal, setGoal] = useState("");
  const [tone, setTone] = useState("Profissional e claro");
  const [targetLang, setTargetLang] = useState("Inglês (EN)");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AiCentralResult | null>(null);
  const [history, setHistory] = useState<AiCentralResult[]>([]);
  const [copied, setCopied] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  const activeTool = AI_QUICK_TOOLS.find((t) => t.id === selectedToolId) || AI_QUICK_TOOLS[0];

  const handleRunTool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    setLoading(true);
    setError("");
    setSavedFlag(false);
    try {
      const data = await safeFetchJson<AiCentralResult>("/api/ai/central-tool", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toolId: selectedToolId,
          input: input.trim(),
          brandName: activeTool.showBrand ? brandName.trim() || undefined : undefined,
          goal: activeTool.showGoal ? goal.trim() || undefined : undefined,
          tone,
          targetLang,
        }),
      });
      setResult(data);
      setHistory((prev) => [data, ...prev].slice(0, 12));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao executar ferramenta de IA.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation between Chat Oficial and 17 Quick Tools */}
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-4">
          <div>
            <p className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[#0b3ba8]">
              CENTRAL DE IA · PH DIGITAL ARTES & PH PROMPT
            </p>
            <h1 className="font-display text-2xl font-extrabold text-[var(--foreground)]">
              Inteligência Artificial Integrada
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMode("chat")}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition-colors ${
                mode === "chat"
                  ? "bg-[#0b3ba8] text-white"
                  : "border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)]"
              }`}
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Chat Oficial Treinado
            </button>
            <button
              type="button"
              onClick={() => setMode("tools")}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition-colors ${
                mode === "tools"
                  ? "bg-[#0b3ba8] text-white"
                  : "border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              17 Ferramentas Rápidas IA
            </button>
          </div>
        </div>
      </div>

      {mode === "chat" ? (
        <ChatView
          messages={messages}
          onMessagesChange={onMessagesChange}
          initialPrompt={initialPrompt}
          onConsumeInitialPrompt={onConsumeInitialPrompt}
        />
      ) : (
        <div className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Sidebar tool picker */}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:col-span-4 lg:grid-cols-1">
              {AI_QUICK_TOOLS.map((t) => {
                const Icon = t.icon;
                const active = t.id === selectedToolId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSelectedToolId(t.id);
                      setError("");
                    }}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left text-xs font-bold transition-colors ${
                      active
                        ? "border-[#0b3ba8] bg-[#0b3ba8] text-white"
                        : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:border-[#0b3ba8]"
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? "text-white" : "text-[#0b3ba8]"}`} />
                    <span className="truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Workspace */}
            <div className="space-y-5 lg:col-span-8">
              <form
                onSubmit={handleRunTool}
                className="space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-extrabold text-[var(--foreground)]">
                    {activeTool.label}
                  </h2>
                  <span className="font-mono-tech text-[11px] text-[#0b3ba8]">Geração Instantânea</span>
                </div>

                <textarea
                  rows={4}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={activeTool.placeholder}
                  className="w-full rounded-2xl border border-[var(--input)] bg-[var(--background)] px-4 py-3 text-sm text-[var(--foreground)] focus:border-[#0b3ba8] focus:outline-none"
                />

                {(activeTool.showBrand || activeTool.showGoal) && (
                  <>
                    <div className={`grid gap-3 ${activeTool.showBrand && activeTool.showGoal ? "sm:grid-cols-2" : "sm:grid-cols-1"}`}>
                      {activeTool.showBrand && (
                        <div>
                          <label className="text-[11px] font-semibold text-[var(--muted-foreground)]">
                            Nome da sua marca / empresa (opcional)
                          </label>
                          <input
                            type="text"
                            value={brandName}
                            onChange={(e) => setBrandName(e.target.value)}
                            maxLength={80}
                            placeholder="Ex: Hanaxi Essencial, Sua Loja..."
                            className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--foreground)] focus:border-[#0b3ba8] focus:outline-none"
                          />
                        </div>
                      )}
                      {activeTool.showGoal && (
                        <div>
                          <label className="text-[11px] font-semibold text-[var(--muted-foreground)]">
                            {activeTool.id === "nomes"
                              ? "Estilo / posicionamento desejado (opcional)"
                              : activeTool.showBrand
                              ? "Objetivo do conteúdo (opcional)"
                              : "Objetivo (opcional)"}
                          </label>
                          <input
                            type="text"
                            value={goal}
                            onChange={(e) => setGoal(e.target.value)}
                            maxLength={140}
                            placeholder={activeTool.goalPlaceholder || "Ex: Vender no Instagram, chamar no WhatsApp..."}
                            className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--foreground)] focus:border-[#0b3ba8] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>

                    {activeTool.showBrand && (
                      <p className="text-[11px] text-[var(--muted-foreground)]">
                        Os textos são gerados de forma profissional e exclusiva com o nome da sua marca e do seu objetivo.
                      </p>
                    )}
                  </>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] font-semibold text-[var(--muted-foreground)]">Tom de voz</label>
                    <select
                      value={tone}
                      onChange={(e) => setTone(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-xs font-semibold"
                    >
                      <option value="Profissional e claro">Profissional e claro</option>
                      <option value="Persuasivo de vendas">Persuasivo de vendas</option>
                      <option value="Criativo e descontraído">Criativo e descontraído</option>
                      <option value="Educativo e didático">Educativo e didático</option>
                      <option value="Sofisticado / Premium">Sofisticado / Premium</option>
                    </select>
                  </div>
                  {selectedToolId === "tradutor" && (
                    <div>
                      <label className="text-[11px] font-semibold text-[var(--muted-foreground)]">Idioma destino</label>
                      <select
                        value={targetLang}
                        onChange={(e) => setTargetLang(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-xs font-semibold"
                      >
                        <option value="Inglês (EN)">Inglês (EN)</option>
                        <option value="Espanhol (ES)">Espanhol (ES)</option>
                        <option value="Francês (FR)">Francês (FR)</option>
                        <option value="Italiano (IT)">Italiano (IT)</option>
                        <option value="Alemão (DE)">Alemão (DE)</option>
                        <option value="Português Brasileiro (pt-BR)">Português Brasileiro (pt-BR)</option>
                      </select>
                    </div>
                  )}
                </div>

                {error && <p className="text-xs font-semibold text-red-600">{error}</p>}

                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="ai-btn-glow inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl py-3 text-xs font-bold uppercase tracking-wide text-white disabled:opacity-50"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {loading ? "Processando com IA..." : `Executar ${activeTool.label}`}
                </button>
              </form>

              {result && (
                <div className="space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-extrabold text-[var(--foreground)]">{result.title}</h3>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(result.content);
                          setCopied(true);
                          window.setTimeout(() => setCopied(false), 1600);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold"
                      >
                        {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        {copied ? "Copiado!" : "Copiar Texto"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSaveResult(result);
                          setSavedFlag(true);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#dfeefd] px-3 py-1.5 text-xs font-bold text-[#0b3ba8]"
                      >
                        <Save className="h-3.5 w-3.5" />
                        {savedFlag ? "Salvo em Projetos & Biblioteca!" : "Salvar"}
                      </button>
                    </div>
                  </div>

                  <div className="whitespace-pre-wrap rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4 text-sm leading-relaxed text-[var(--foreground)]">
                    {result.content}
                  </div>

                  {result.variations?.length > 0 && (
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#0b3ba8]">Variações / Opções Extras</p>
                      <ul className="mt-2 space-y-2 text-xs text-[var(--foreground)]">
                        {result.variations.map((v, i) => (
                          <li key={i} className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3">
                            {v}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.tips?.length > 0 && (
                    <div className="rounded-2xl bg-[#f4f8fd] p-4 dark:bg-[var(--muted)]">
                      <p className="text-xs font-bold text-[#0b3ba8]">Dicas de Uso</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[var(--muted-foreground)]">
                        {result.tips.map((tip, i) => (
                          <li key={i}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {history.length > 1 && (
                <div className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                    Histórico desta sessão ({history.length})
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {history.map((h, i) => (
                      <button
                        key={`${h.createdAt}-${i}`}
                        type="button"
                        onClick={() => setResult(h)}
                        className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-xs font-semibold hover:border-[#0b3ba8]"
                      >
                        {h.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
