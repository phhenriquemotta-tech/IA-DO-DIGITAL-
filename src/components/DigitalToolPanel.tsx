import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Eye,
  FileCode,
  Loader2,
  Play,
  Sparkles,
  Square,
  Table2,
} from "lucide-react";
import type {
  BrandData,
  CalendarData,
  CarouselData,
  DeckData,
  GenerationProfileId,
  LandingData,
  StructuredToolData,
  StudioLanguage,
  StudioToolId,
} from "../types/studio";
import {
  downloadBlob,
  generateBrandPdfBlob,
  generateDeckPdfBlob,
  generateDocPdfBlob,
  getSafeFilename,
} from "../lib/pdf";
import { safeFetchJson } from "../lib/api";
import { downloadVoiceWav, findVoicePersona, speakWithPersona, stopAllSpeech } from "../data/voices";
import { VoicePicker } from "./VoicePicker";

type PanelToolId = Exclude<StudioToolId, "ebook" | "video" | "image" | "music"> | "business";

interface DigitalToolPanelProps {
  tool: PanelToolId;
  businessMode?: string;
  initialData?: unknown;
  onSaved: (kind: PanelToolId, title: string, subtitle: string, payload: unknown) => void;
  onOpenPdf: (blob: Blob, filename: string, title: string) => void;
}

const TOOL_META: Record<
  string,
  { title: string; subtitle: string; placeholder: string; button: string }
> = {
  landing: {
    title: "Landing Pages & Código",
    subtitle: "Páginas HTML5 responsivas com visualização ao vivo e download imediato.",
    placeholder: "Ex: Landing page moderna para curso de IA aplicada a negócios com garantia de 7 dias...",
    button: "Gerar Landing Page",
  },
  carousel: {
    title: "Carrosséis Virais",
    subtitle: "Sequência slide a slide com gancho estratégico, legenda pronta e hashtags.",
    placeholder: "Ex: 7 erros que impedem pequenas empresas de vender mais usando inteligência artificial...",
    button: "Criar Carrossel",
  },
  deck: {
    title: "Apresentações & Pitch Decks",
    subtitle: "Slides executivos em formato paisagem com notas do apresentador e PDF real.",
    placeholder: "Ex: Apresentação comercial para agência digital vendendo automações e tráfego pago...",
    button: "Gerar Apresentação PDF",
  },
  brand: {
    title: "Identidade Visual & Brand Book",
    subtitle: "Nomes, slogan, paleta HEX copiável, tipografia e Brand Book exportável em PDF.",
    placeholder: "Ex: Marca tecnológica de consultoria em IA focada em escalar negócios locais...",
    button: "Criar Identidade Visual",
  },
  copy: {
    title: "Copy & Funis de Venda",
    subtitle: "Headlines, estrutura de página de vendas/VSL, sequência de emails e fechamento.",
    placeholder: "Ex: Mentoria de 6 semanas para profissionais aprenderem automação sem programar...",
    button: "Gerar Copy e Funil",
  },
  prompt: {
    title: "Laboratório Multi-IA de Prompts",
    subtitle: "Prompts estruturados e editáveis nos estilos ChatGPT, Gemini, Claude, Midjourney, Flux, Sora e Veo.",
    placeholder: "Ex: Quero criar prompts profissionais para anúncios de produtos de luxo em vídeo e imagem...",
    button: "Gerar Pacote de Prompts",
  },
  voice: {
    title: "Áudio & Narração Neural",
    subtitle: "Roteiros naturais com 24 vozes neurais de estúdio e download direto em .WAV.",
    placeholder: "Ex: Narração de 2 minutos para vídeo institucional futurista sobre transformação digital...",
    button: "Gerar Narração",
  },
  calendar: {
    title: "Calendário Editorial",
    subtitle: "Planejamento dia a dia com formato, pilar, tema, gancho e CTA pronto para CSV e PDF.",
    placeholder: "Ex: Calendário de conteúdo para perfil de tecnologia e vendas digitais focado em atrair clientes...",
    button: "Gerar Calendário",
  },
  course: {
    title: "Gerador de Curso & Ementa",
    subtitle: "Estrutura completa de módulos, aulas, exercícios práticos, materiais e bônus em PDF.",
    placeholder: "Ex: Curso online prático de criação de conteúdo e design com IA para iniciantes...",
    button: "Estruturar Curso PDF",
  },
  article: {
    title: "Artigos & SEO",
    subtitle: "Artigos completos otimizados para busca com exportação em PDF, Markdown e HTML.",
    placeholder: "Ex: Como automatizar o atendimento ao cliente com inteligência artificial em 2026...",
    button: "Escrever Artigo",
  },
  research: {
    title: "Pesquisador & Análise Estratégica",
    subtitle: "Síntese aprofundada com achados, comparativos, riscos, oportunidades e plano de ação.",
    placeholder: "Ex: Comparar estratégias de monetização de produtos digitais para pequenas marcas em 2026...",
    button: "Gerar Análise PDF",
  },
  ads: {
    title: "Anúncios & Criativos",
    subtitle: "Variações A/B de headlines, textos principais, CTAs e segmentação para Meta, Google e TikTok.",
    placeholder: "Ex: Campanha para vender mentoria de produtividade com IA para empreendedores locais...",
    button: "Gerar Anúncios",
  },
  social: {
    title: "Posts & Legendas",
    subtitle: "Legendas curtas, médias e completas com ganchos, CTA e hashtags estratégicas.",
    placeholder: "Ex: Post sobre como uma boa identidade visual aumenta a confiança e as vendas no Instagram...",
    button: "Criar Legendas",
  },
  newsletter: {
    title: "Newsletter & Email",
    subtitle: "Assuntos A/B de alta abertura, pré-header, corpo completo e variação curta para envio.",
    placeholder: "Ex: Email de boas-vindas ou lançamento de uma coleção digital com oferta por tempo limitado...",
    button: "Gerar Email",
  },
  proposal: {
    title: "Proposta Comercial & Orçamento",
    subtitle: "Escopo detalhado, entregáveis, cronograma, condições e PDF executivo pronto para enviar.",
    placeholder: "Ex: Proposta de pacote mensal de design, vídeos curtos e páginas de captura para clínica...",
    button: "Gerar Proposta PDF",
  },
  quiz: {
    title: "Quiz & Avaliações",
    subtitle: "Perguntas objetivas, alternativas, gabarito comentado e faixa de resultados em PDF.",
    placeholder: "Ex: Quiz de 10 perguntas para avaliar o nível de maturidade digital de um pequeno negócio...",
    button: "Criar Quiz PDF",
  },
  checklist: {
    title: "Checklist & SOP",
    subtitle: "Passo a passo operacional por fases com critérios de verificação e download em PDF/MD.",
    placeholder: "Ex: Checklist completo para lançar um produto digital do planejamento até o pós-venda...",
    button: "Gerar Checklist",
  },
  business: {
    title: "Documentos Empresariais",
    subtitle: "Orçamento inteligente, briefing, consultoria de serviços e plano de divulgação.",
    placeholder: "Descreva sua empresa, objetivo, prazo ou dúvida para gerar um documento profissional...",
    button: "Gerar Documento PDF",
  },
};

function calendarToCsv(data: CalendarData): string {
  const esc = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = ["Dia,Formato,Pilar,Tema,Gancho,CTA"];
  for (const e of Array.isArray(data.entries) ? data.entries : []) {
    lines.push([esc(e.day), esc(e.format), esc(e.pillar), esc(e.headline), esc(e.hook), esc(e.cta)].join(","));
  }
  return lines.join("\n");
}

function calendarToStructured(data: CalendarData): StructuredToolData {
  const entries = Array.isArray(data.entries) ? data.entries : [];
  return {
    tool: "calendar",
    title: data.title || "Calendário Editorial",
    summary: `${data.platform || "Redes Sociais"} · ${entries.length} dias planejados — ${data.summary || ""}`,
    sections: entries.map((entry, idx) => ({
      heading: `Dia ${String(entry.day ?? idx + 1).padStart(2, "0")} — ${entry.format || ""} (${entry.pillar || ""})`,
      content: `${entry.headline || ""}\nGancho: ${entry.hook || ""}\nCTA: ${entry.cta || ""}`,
    })),
    readyToCopy: entries
      .map((e, idx) => `Dia ${e.day ?? idx + 1} [${e.format || ""} · ${e.pillar || ""}]: ${e.headline || ""} | Gancho: ${e.hook || ""} | CTA: ${e.cta || ""}`)
      .join("\n"),
    nextSteps: [
      "Exporte o CSV para abrir no Excel ou Google Planilhas.",
      "Use a ferramenta Carrossel ou Vídeo para produzir cada pauta em segundos.",
    ],
    createdAt: data.createdAt || new Date().toISOString(),
  };
}

function carouselToStructured(data: CarouselData): StructuredToolData {
  const slides = Array.isArray(data.slides) ? data.slides : [];
  return {
    tool: "carousel",
    title: data.title,
    summary: `${data.platform} · ${slides.length} slides`,
    sections: [
      ...slides.map((s) => ({
        heading: `Slide ${String(s.number).padStart(2, "0")} — ${s.role}: ${s.headline}`,
        content: `${s.body}\nDireção visual: ${s.visualTip}`,
      })),
      {
        heading: "Legenda e Hashtags",
        content: `${data.caption}\n\n${(data.hashtags ?? []).join(" ")}`,
      },
    ],
    readyToCopy: `${data.caption}\n\n${(data.hashtags ?? []).join(" ")}`,
    nextSteps: ["Monte cada slide no seu editor favorito usando a direção visual sugerida."],
    createdAt: data.createdAt,
  };
}

function structuredToMarkdown(data: StructuredToolData): string {
  const lines = [`# ${data.title || "Documento"}`, "", data.summary || "", ""];
  for (const sec of Array.isArray(data.sections) ? data.sections : []) {
    lines.push(`## ${sec.heading || ""}`, "", sec.content || "", "");
    if (Array.isArray(sec.bullets) && sec.bullets.length) {
      for (const b of sec.bullets) lines.push(`- ${b}`);
      lines.push("");
    }
  }
  if (Array.isArray(data.nextSteps) && data.nextSteps.length) {
    lines.push("## Próximos Passos", "");
    data.nextSteps.forEach((s, i) => lines.push(`${i + 1}. ${s}`));
  }
  return lines.join("\n");
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function structuredToHtml(data: StructuredToolData): string {
  const sectionsHtml = (Array.isArray(data.sections) ? data.sections : [])
    .map(
      (sec) => `<section style="margin-bottom:24px;">
  <h2>${escapeHtml(sec.heading || "")}</h2>
  <p style="white-space:pre-line;">${escapeHtml(sec.content || "")}</p>
  ${
    Array.isArray(sec.bullets) && sec.bullets.length
      ? `<ul>${sec.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`
      : ""
  }
</section>`
    )
    .join("\n");
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(data.title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; max-width: 780px; margin: 40px auto; padding: 0 24px; line-height: 1.7; color: #0f172a; }
    h1 { font-size: 2rem; margin-bottom: 8px; }
    h2 { font-size: 1.25rem; color: #1d4ed8; margin-top: 28px; }
    p.summary { color: #475569; font-size: 1.05rem; margin-bottom: 32px; }
  </style>
</head>
<body>
  <article>
    <h1>${escapeHtml(data.title)}</h1>
    <p class="summary">${escapeHtml(data.summary)}</p>
    ${sectionsHtml}
  </article>
</body>
</html>`;
}

export function DigitalToolPanel({
  tool,
  businessMode,
  initialData,
  onSaved,
  onOpenPdf,
}: DigitalToolPanelProps) {
  const [input, setInput] = useState("");
  const [profile, setProfile] = useState<GenerationProfileId>("equilibrado");
  const [language, setLanguage] = useState<StudioLanguage>("pt-BR");

  // Shared & per-tool options
  const [platform, setPlatform] = useState("Instagram");
  const [slideCount, setSlideCount] = useState(7);
  const [deckSlides, setDeckSlides] = useState(8);
  const [palette, setPalette] = useState("Azul cobalto e branco limpo");
  const [goal, setGoal] = useState("Conversão e vendas");
  const [visualTheme, setVisualTheme] = useState("Claro minimalista");
  const [hookStyle, setHookStyle] = useState("Dado ou pergunta forte");
  const [deckType, setDeckType] = useState("Apresentação comercial");
  const [personality, setPersonality] = useState("Tecnológica e minimalista");
  const [targetAi, setTargetAi] = useState("Multi-IA (ChatGPT / Gemini / Claude)");
  const [technique, setTechnique] = useState("Estruturado com papel e variáveis");
  const [framework, setFramework] = useState("AIDA");
  const [channel, setChannel] = useState("Página de vendas / VSL");
  const [voiceFormat, setVoiceFormat] = useState("Locução institucional");
  const [days, setDays] = useState(15);
  const [moduleCount, setModuleCount] = useState(6);
  const [keywords, setKeywords] = useState("");
  const [adPlatform, setAdPlatform] = useState("Meta Ads (Instagram / Facebook)");
  const [emailType, setEmailType] = useState("Newsletter semanal");
  const [questionCount, setQuestionCount] = useState(10);
  const [itemCount, setItemCount] = useState(15);

  const [loading, setLoading] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<unknown>(initialData ?? null);
  const [copied, setCopied] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [loadingVoice, setLoadingVoice] = useState(false);
  const [voiceWavUrl, setVoiceWavUrl] = useState("");
  const [voicePersonaId, setVoicePersonaId] = useState("f-natural");
  const [speechRate, setSpeechRate] = useState(1.0);
  const [speechPitch, setSpeechPitch] = useState(1.08);
  const [browserVoiceUri, setBrowserVoiceUri] = useState("");

  const meta = TOOL_META[tool] ?? TOOL_META.business;

  useEffect(() => {
    setResult(initialData ?? null);
    setError("");
    setVoiceWavUrl("");
    setLoadingVoice(false);
    stopAllSpeech();
    setSpeaking(false);
    return () => {
      stopAllSpeech();
    };
  }, [tool, initialData]);

  useEffect(() => {
    setVoiceWavUrl("");
  }, [voicePersonaId, language]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) {
      setError("Descreva seu objetivo para gerar.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await safeFetchJson<Record<string, unknown>>("/api/ai/digital-tool", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool,
          input: input.trim(),
          extra: {
            profile,
            language,
            platform,
            slideCount: String(tool === "deck" ? deckSlides : slideCount),
            palette,
            goal,
            visualTheme,
            hookStyle,
            deckType,
            personality,
            targetAi,
            technique,
            framework,
            channel,
            voiceFormat,
            voicePersona: tool === "voice" ? findVoicePersona(voicePersonaId).name : "",
            voiceScriptStyle: tool === "voice" ? findVoicePersona(voicePersonaId).scriptStyle : "",
            days: String(days),
            moduleCount: String(moduleCount),
            keywords: keywords.trim(),
            adPlatform,
            emailType,
            questionCount: String(questionCount),
            itemCount: String(itemCount),
            mode: businessMode || "Consultor empresarial",
          },
        }),
      });
      setResult(data);
      const title =
        (data.title as string) ||
        (data.brandName as string) ||
        meta.title;
      onSaved(tool, title, businessMode || meta.title, data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao conectar com a IA.");
    } finally {
      setLoading(false);
    }
  };

  const copyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      window.setTimeout(() => setCopied(""), 1600);
    } catch {
      // Ignore
    }
  };

  const toggleSpeech = (text: string) => {
    if (speaking || loadingVoice) {
      stopAllSpeech();
      setSpeaking(false);
      setLoadingVoice(false);
      return;
    }
    const persona = findVoicePersona(voicePersonaId);
    setLoadingVoice(true);
    void speakWithPersona({
      text,
      persona,
      language,
      rateOverride: speechRate,
      pitchOverride: speechPitch,
      explicitVoiceUri: browserVoiceUri || undefined,
      onLoading: (isLoading) => setLoadingVoice(isLoading),
      onAudioReady: (dataUrl) => setVoiceWavUrl(dataUrl),
      onStart: () => {
        setLoadingVoice(false);
        setSpeaking(true);
      },
      onEnd: () => {
        setLoadingVoice(false);
        setSpeaking(false);
      },
      onError: () => {
        setLoadingVoice(false);
        setSpeaking(false);
      },
    });
  };

  const selectCls =
    "mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none";

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[var(--foreground)]">
              {tool === "business" && businessMode ? businessMode : meta.title}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">{meta.subtitle}</p>
          </div>
          <span className="font-mono-tech text-xs text-[var(--primary)]">Ilimitado</span>
        </div>

        <div className="mt-5 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--foreground)]">
                Descreva sua ideia
              </span>
              <button
                type="button"
                disabled={enhancing || !input.trim()}
                onClick={async () => {
                  setEnhancing(true);
                  setError("");
                  try {
                    const data = await safeFetchJson<{ enhanced: string }>("/api/ai/enhance", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        text: input.trim(),
                        tool: tool === "business" && businessMode ? businessMode : meta.title,
                        language,
                      }),
                    });
                    if (data.enhanced) setInput(data.enhanced);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Erro ao aprimorar ideia.");
                  } finally {
                    setEnhancing(false);
                  }
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--primary)] bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold text-[var(--primary)] hover:opacity-90 disabled:opacity-50"
              >
                {enhancing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                {enhancing ? "Aprimorando..." : "Aprimorar ideia com IA"}
              </button>
            </div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={4}
              placeholder={meta.placeholder}
              className="w-full rounded-2xl border border-[var(--input)] bg-[var(--background)] px-4 py-3 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--ai-cyan)] focus:outline-none"
            />
          </div>

          {tool === "voice" && (
            <VoicePicker
              label="Voz da locução (24 vozes neurais)"
              selectedId={voicePersonaId}
              onSelect={setVoicePersonaId}
              language={language}
              rate={speechRate}
              pitch={speechPitch}
              onRateChange={setSpeechRate}
              onPitchChange={setSpeechPitch}
              browserVoiceUri={browserVoiceUri}
              onBrowserVoiceChange={setBrowserVoiceUri}
            />
          )}

          {/* Universal + Tool-specific Options */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                Perfil de escrita
              </label>
              <select
                value={profile}
                onChange={(e) => setProfile(e.target.value as GenerationProfileId)}
                className={selectCls}
              >
                <option value="sol">Sol — Criativo & Magnético</option>
                <option value="luna">Luna — Estratégico & Analítico</option>
                <option value="gemini">Gemini Cinema — Visual & Moderno</option>
                <option value="editorial">Editorial Best-Seller (Claude)</option>
                <option value="impacto">Alta Conversão (Performance)</option>
                <option value="equilibrado">Equilibrado</option>
                <option value="profundo">Profundo e analítico</option>
                <option value="tecnico">Técnico e estruturado</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                Idioma
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as StudioLanguage)}
                className={selectCls}
              >
                <option value="pt-BR">Português (BR)</option>
                <option value="en">Inglês (EN)</option>
                <option value="es">Espanhol (ES)</option>
              </select>
            </div>

            {tool === "landing" && (
              <>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                    Objetivo
                  </label>
                  <select value={goal} onChange={(e) => setGoal(e.target.value)} className={selectCls}>
                    <option value="Conversão e vendas">Conversão e vendas</option>
                    <option value="Captação de leads">Captação de leads</option>
                    <option value="Lançamento de produto">Lançamento de produto</option>
                    <option value="Agendamento / consultoria">Agendamento / consultoria</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                    Tema visual
                  </label>
                  <select value={visualTheme} onChange={(e) => setVisualTheme(e.target.value)} className={selectCls}>
                    <option value="Claro minimalista">Claro minimalista</option>
                    <option value="Escuro tecnológico">Escuro tecnológico</option>
                    <option value="Editorial sofisticado">Editorial sofisticado</option>
                    <option value="Alto contraste comercial">Alto contraste comercial</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                    Paleta desejada
                  </label>
                  <input
                    type="text"
                    value={palette}
                    onChange={(e) => setPalette(e.target.value)}
                    placeholder="Ex: Azul cobalto e branco limpo"
                    className={selectCls}
                  />
                </div>
              </>
            )}

            {tool === "carousel" && (
              <>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                    Plataforma
                  </label>
                  <select value={platform} onChange={(e) => setPlatform(e.target.value)} className={selectCls}>
                    <option value="Instagram">Instagram</option>
                    <option value="LinkedIn">LinkedIn</option>
                    <option value="TikTok">TikTok</option>
                    <option value="Threads / X">Threads / X</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                    Slides
                  </label>
                  <select
                    value={slideCount}
                    onChange={(e) => setSlideCount(Number(e.target.value))}
                    className={selectCls}
                  >
                    <option value={5}>5 slides</option>
                    <option value={7}>7 slides</option>
                    <option value={10}>10 slides</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                    Estilo do gancho
                  </label>
                  <select value={hookStyle} onChange={(e) => setHookStyle(e.target.value)} className={selectCls}>
                    <option value="Dado ou pergunta forte">Dado ou pergunta forte</option>
                    <option value="Erro comum / alerta">Erro comum / alerta</option>
                    <option value="Lista prática rápida">Lista prática rápida</option>
                    <option value="História curta">História curta</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                    Objetivo
                  </label>
                  <select value={goal} onChange={(e) => setGoal(e.target.value)} className={selectCls}>
                    <option value="Educar e gerar engajamento">Educar e engajar</option>
                    <option value="Gerar salvamentos">Gerar salvamentos</option>
                    <option value="Atrair clientes">Atrair clientes</option>
                    <option value="Construir autoridade">Construir autoridade</option>
                  </select>
                </div>
              </>
            )}

            {tool === "deck" && (
              <>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                    Tipo de deck
                  </label>
                  <select value={deckType} onChange={(e) => setDeckType(e.target.value)} className={selectCls}>
                    <option value="Apresentação comercial">Apresentação comercial</option>
                    <option value="Pitch para investidores">Pitch para investidores</option>
                    <option value="Aula / workshop">Aula / workshop</option>
                    <option value="Relatório executivo">Relatório executivo</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                    Slides
                  </label>
                  <select
                    value={deckSlides}
                    onChange={(e) => setDeckSlides(Number(e.target.value))}
                    className={selectCls}
                  >
                    <option value={6}>6 slides</option>
                    <option value={8}>8 slides</option>
                    <option value={10}>10 slides</option>
                    <option value={12}>12 slides</option>
                    <option value={15}>15 slides</option>
                  </select>
                </div>
              </>
            )}

            {tool === "brand" && (
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                  Personalidade da marca
                </label>
                <select value={personality} onChange={(e) => setPersonality(e.target.value)} className={selectCls}>
                  <option value="Tecnológica e minimalista">Tecnológica e minimalista</option>
                  <option value="Sofisticada e premium">Sofisticada e premium</option>
                  <option value="Jovem, criativa e vibrante">Jovem, criativa e vibrante</option>
                  <option value="Confiável e corporativa">Confiável e corporativa</option>
                  <option value="Natural e acolhedora">Natural e acolhedora</option>
                </select>
              </div>
            )}

            {tool === "prompt" && (
              <>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                    IA / estilo de destino
                  </label>
                  <select value={targetAi} onChange={(e) => setTargetAi(e.target.value)} className={selectCls}>
                    <option value="Multi-IA (ChatGPT / Gemini / Claude)">Multi-IA (ChatGPT / Gemini / Claude)</option>
                    <option value="ChatGPT (estilo avançado)">Estilo ChatGPT</option>
                    <option value="Gemini">Estilo Gemini</option>
                    <option value="Claude">Estilo Claude</option>
                    <option value="Midjourney v6/v7">Estilo Midjourney</option>
                    <option value="Flux Pro">Estilo Flux Pro</option>
                    <option value="Sora / Veo (Vídeo)">Sora / Veo (Vídeo)</option>
                    <option value="Programação / Código">Programação / Código</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                    Técnica
                  </label>
                  <select value={technique} onChange={(e) => setTechnique(e.target.value)} className={selectCls}>
                    <option value="Estruturado com papel e variáveis">Papel + variáveis editáveis</option>
                    <option value="Passo a passo (Chain-of-Thought)">Passo a passo detalhado</option>
                    <option value="Exemplos (Few-Shot)">Com exemplos práticos</option>
                    <option value="Sistema reutilizável">System Prompt reutilizável</option>
                  </select>
                </div>
              </>
            )}

            {tool === "copy" && (
              <>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                    Framework
                  </label>
                  <select value={framework} onChange={(e) => setFramework(e.target.value)} className={selectCls}>
                    <option value="AIDA">AIDA (Atenção, Interesse, Desejo, Ação)</option>
                    <option value="PAS">PAS (Problema, Agitação, Solução)</option>
                    <option value="Storytelling">Storytelling</option>
                    <option value="BAB">Antes, Depois e Ponte</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                    Canal
                  </label>
                  <select value={channel} onChange={(e) => setChannel(e.target.value)} className={selectCls}>
                    <option value="Página de vendas / VSL">Página de vendas / VSL</option>
                    <option value="Anúncio pago (Meta / Google)">Anúncio pago</option>
                    <option value="Sequência de WhatsApp">Sequência de WhatsApp</option>
                    <option value="Email marketing">Email marketing</option>
                  </select>
                </div>
              </>
            )}

            {tool === "voice" && (
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                  Formato de locução
                </label>
                <select value={voiceFormat} onChange={(e) => setVoiceFormat(e.target.value)} className={selectCls}>
                  <option value="Locução institucional">Locução institucional</option>
                  <option value="Podcast / conversa natural">Podcast / conversa natural</option>
                  <option value="Comercial rápido">Comercial rápido</option>
                  <option value="Documentário narrado">Documentário narrado</option>
                  <option value="Meditação / áudio calmo">Áudio calmo e guiado</option>
                </select>
              </div>
            )}

            {tool === "calendar" && (
              <>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                    Período
                  </label>
                  <select
                    value={days}
                    onChange={(e) => setDays(Number(e.target.value))}
                    className={selectCls}
                  >
                    <option value={7}>7 dias</option>
                    <option value={15}>15 dias</option>
                    <option value={30}>30 dias</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                    Rede / canal
                  </label>
                  <select value={platform} onChange={(e) => setPlatform(e.target.value)} className={selectCls}>
                    <option value="Instagram e TikTok">Instagram e TikTok</option>
                    <option value="Instagram">Instagram</option>
                    <option value="YouTube">YouTube</option>
                    <option value="LinkedIn">LinkedIn</option>
                    <option value="Blog e Redes Sociais">Blog e Redes Sociais</option>
                  </select>
                </div>
              </>
            )}

            {tool === "course" && (
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                  Quantidade de módulos
                </label>
                <select
                  value={moduleCount}
                  onChange={(e) => setModuleCount(Number(e.target.value))}
                  className={selectCls}
                >
                  <option value={4}>4 módulos (curso rápido)</option>
                  <option value={6}>6 módulos (completo)</option>
                  <option value={8}>8 módulos (formação)</option>
                  <option value={12}>12 módulos (extensivo)</option>
                </select>
              </div>
            )}

            {tool === "article" && (
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                  Palavras-chave SEO (opcional)
                </label>
                <input
                  type="text"
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  placeholder="Ex: inteligência artificial, automação, produtividade"
                  className={selectCls}
                />
              </div>
            )}

            {tool === "ads" && (
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                  Plataforma de anúncio
                </label>
                <select value={adPlatform} onChange={(e) => setAdPlatform(e.target.value)} className={selectCls}>
                  <option value="Meta Ads (Instagram / Facebook)">Meta Ads (Instagram / Facebook)</option>
                  <option value="Google Ads (Rede de Pesquisa)">Google Ads (Pesquisa)</option>
                  <option value="TikTok Ads">TikTok Ads</option>
                  <option value="YouTube Ads">YouTube Ads</option>
                  <option value="LinkedIn Ads">LinkedIn Ads</option>
                </select>
              </div>
            )}

            {tool === "social" && (
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                  Rede social
                </label>
                <select value={platform} onChange={(e) => setPlatform(e.target.value)} className={selectCls}>
                  <option value="Instagram">Instagram</option>
                  <option value="LinkedIn">LinkedIn</option>
                  <option value="TikTok">TikTok</option>
                  <option value="Threads / X">Threads / X</option>
                  <option value="Facebook">Facebook</option>
                </select>
              </div>
            )}

            {tool === "newsletter" && (
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                  Tipo de email
                </label>
                <select value={emailType} onChange={(e) => setEmailType(e.target.value)} className={selectCls}>
                  <option value="Newsletter semanal">Newsletter semanal</option>
                  <option value="Boas-vindas">Boas-vindas</option>
                  <option value="Lançamento / Oferta">Lançamento / Oferta</option>
                  <option value="Reativação de contatos">Reativação de contatos</option>
                  <option value="Pós-venda / Fidelização">Pós-venda / Fidelização</option>
                </select>
              </div>
            )}

            {tool === "quiz" && (
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                  Quantidade de perguntas
                </label>
                <select
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className={selectCls}
                >
                  <option value={5}>5 perguntas</option>
                  <option value={10}>10 perguntas</option>
                  <option value={15}>15 perguntas</option>
                  <option value={20}>20 perguntas</option>
                </select>
              </div>
            )}

            {tool === "checklist" && (
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--foreground)]">
                  Nível de detalhe
                </label>
                <select
                  value={itemCount}
                  onChange={(e) => setItemCount(Number(e.target.value))}
                  className={selectCls}
                >
                  <option value={10}>Essencial (10 itens)</option>
                  <option value={15}>Completo (15 itens)</option>
                  <option value={25}>Operacional (25 itens)</option>
                </select>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--border)] pt-4">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full bg-[var(--primary)] px-6 py-2.5 text-sm font-medium text-[var(--primary-foreground)] transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Gerando...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {meta.button}
                </>
              )}
            </button>
          </div>

          {error && (
            <p className="rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </p>
          )}
        </div>
      </form>

      {/* LANDING RESULT */}
      {tool === "landing" && Boolean(result) && typeof (result as LandingData).htmlCode === "string" && (() => {
        const data = result as LandingData;
        return (
          <div className="ai-glass space-y-4 rounded-3xl border border-[var(--border)] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[var(--foreground)]">{data.title}</h3>
                <p className="text-xs text-[var(--muted-foreground)]">{data.summary}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => copyText(data.htmlCode, "html")}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]"
                >
                  {copied === "html" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied === "html" ? "HTML copiado" : "Copiar HTML"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      new Blob([data.htmlCode], { type: "text/html;charset=utf-8" }),
                      getSafeFilename(data.title, "html")
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--primary-foreground)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Baixar .HTML
                </button>
              </div>
            </div>
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-white">
              <iframe
                title={`Preview ${data.title}`}
                sandbox="allow-scripts"
                srcDoc={data.htmlCode}
                className="h-[520px] w-full border-0"
              />
            </div>
          </div>
        );
      })()}

      {/* CAROUSEL RESULT */}
      {tool === "carousel" && Boolean(result) && Array.isArray((result as CarouselData).slides) && (() => {
        const data = result as CarouselData;
        const asDoc = carouselToStructured(data);
        return (
          <div className="ai-glass space-y-5 rounded-3xl border border-[var(--border)] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono-tech text-xs text-[var(--primary)]">
                  {data.platform} · {(data.slides ?? []).length} slides
                </p>
                <h3 className="font-display text-xl font-bold text-[var(--foreground)]">{data.title}</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    copyText(`${data.caption}\n\n${(data.hashtags ?? []).join(" ")}`, "caption")
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]"
                >
                  {copied === "caption" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied === "caption" ? "Copiado" : "Copiar legenda"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      new Blob([structuredToMarkdown(asDoc)], { type: "text/markdown;charset=utf-8" }),
                      getSafeFilename(data.title, "md")
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]"
                >
                  <FileCode className="h-3.5 w-3.5" />
                  .MD
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenPdf(
                      generateDocPdfBlob(asDoc, "CARROSSEL"),
                      getSafeFilename(data.title, "pdf"),
                      data.title
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--primary)] bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--primary)]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Abrir PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      generateDocPdfBlob(asDoc, "CARROSSEL"),
                      getSafeFilename(data.title, "pdf")
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--primary-foreground)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Baixar PDF
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.slides.map((s) => (
                <div
                  key={s.number}
                  className="flex flex-col justify-between rounded-2xl bg-[var(--muted)] p-5"
                >
                  <div>
                    <p className="font-mono-tech text-xs text-[var(--primary)]">
                      Slide {String(s.number).padStart(2, "0")} · {s.role}
                    </p>
                    <h4 className="mt-2 font-display text-lg font-bold text-[var(--foreground)]">
                      {s.headline}
                    </h4>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
                      {s.body}
                    </p>
                  </div>
                  <p className="mt-4 border-t border-[var(--border)] pt-2.5 text-xs text-[var(--muted-foreground)]">
                    Direção visual: {s.visualTip}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4">
              <p className="text-xs font-semibold text-[var(--foreground)]">Legenda sugerida</p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--muted-foreground)]">
                {data.caption}
              </p>
              <p className="mt-3 text-xs text-[var(--primary)]">{(Array.isArray(data.hashtags) ? data.hashtags : []).join(" ")}</p>
            </div>
          </div>
        );
      })()}

      {/* DECK RESULT */}
      {tool === "deck" && Boolean(result) && Array.isArray((result as DeckData).slides) && (() => {
        const data = result as DeckData;
        return (
          <div className="ai-glass space-y-5 rounded-3xl border border-[var(--border)] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[var(--foreground)]">{data.title}</h3>
                <p className="text-xs text-[var(--muted-foreground)]">{data.subtitle}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onOpenPdf(
                      generateDeckPdfBlob(data),
                      getSafeFilename(data.title, "pdf"),
                      data.title
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--primary)] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--primary)]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Abrir PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      generateDeckPdfBlob(data),
                      getSafeFilename(data.title, "pdf")
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--primary-foreground)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Baixar Slides PDF
                </button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {data.slides.map((sl) => (
                <div
                  key={sl.number}
                  className="flex flex-col justify-between rounded-2xl bg-[var(--muted)] p-5"
                >
                  <div>
                    <p className="font-mono-tech text-xs text-[var(--primary)]">
                      Slide {String(sl.number).padStart(2, "0")}
                    </p>
                    <h4 className="mt-1 font-display text-lg font-bold text-[var(--foreground)]">
                      {sl.title}
                    </h4>
                    <p className="text-xs text-[var(--muted-foreground)]">{sl.subtitle}</p>
                    <ul className="mt-3 space-y-1.5 text-sm text-[var(--foreground)]">
                      {(Array.isArray(sl.bullets) ? sl.bullets : []).map((b, i) => (
                        <li key={i}>• {b}</li>
                      ))}
                    </ul>
                  </div>
                  <p className="mt-4 border-t border-[var(--border)] pt-2 text-xs text-[var(--muted-foreground)]">
                    Nota: {sl.speakerNotes}
                  </p>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* BRAND RESULT */}
      {tool === "brand" && Boolean(result) && Array.isArray((result as BrandData).palette) && (() => {
        const data = result as BrandData;
        return (
          <div className="ai-glass space-y-6 rounded-3xl border border-[var(--border)] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-extrabold text-[var(--foreground)]">
                  {data.brandName}
                </h3>
                <p className="text-sm text-[var(--primary)]">{data.tagline}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onOpenPdf(
                      generateBrandPdfBlob(data),
                      getSafeFilename(`${data.brandName}-brandbook`, "pdf"),
                      `Brand Book — ${data.brandName}`
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--primary)] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--primary)]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Abrir Brand Book PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      generateBrandPdfBlob(data),
                      getSafeFilename(`${data.brandName}-brandbook`, "pdf")
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--primary-foreground)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Baixar PDF
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-5">
              {data.palette.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => copyText(c.hex, c.hex)}
                  className="cursor-pointer overflow-hidden rounded-2xl border border-[var(--border)] text-left"
                >
                  <div className="h-20 w-full" style={{ backgroundColor: c.hex }} />
                  <div className="p-2.5">
                    <p className="font-display text-xs font-bold text-[var(--foreground)]">{c.name}</p>
                    <p className="font-mono-tech text-[11px] text-[var(--primary)]">
                      {copied === c.hex ? "Copiado!" : c.hex.toUpperCase()}
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">{c.usage}</p>
                  </div>
                </button>
              ))}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl bg-[var(--muted)] p-4">
                <p className="text-xs font-semibold text-[var(--primary)]">Posicionamento</p>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--foreground)]">
                  {data.positioning}
                </p>
                <p className="mt-3 text-xs text-[var(--muted-foreground)]">
                  Alternativas de nome: {(Array.isArray(data.nameOptions) ? data.nameOptions : []).join(" · ")}
                </p>
              </div>
              <div className="rounded-2xl bg-[var(--muted)] p-4">
                <p className="text-xs font-semibold text-[var(--primary)]">Tipografia e Voz</p>
                <p className="mt-1.5 text-sm font-semibold text-[var(--foreground)]">
                  {data.typography?.display || "Manrope"} + {data.typography?.body || "DM Sans"}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--muted-foreground)]">
                  {data.typography?.rationale || ""}
                </p>
                <p className="mt-3 text-xs text-[var(--foreground)]">
                  Tom: {(Array.isArray(data.toneOfVoice) ? data.toneOfVoice : []).join(" · ")}
                </p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* CALENDAR RESULT */}
      {tool === "calendar" && Boolean(result) && Array.isArray((result as CalendarData).entries) && (() => {
        const data = result as CalendarData;
        const asDoc = calendarToStructured(data);
        return (
          <div className="ai-glass space-y-5 rounded-3xl border border-[var(--border)] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
              <div>
                <p className="font-mono-tech text-xs text-[var(--primary)]">
                  {data.platform} · {data.entries.length} dias
                </p>
                <h3 className="font-display text-xl font-bold text-[var(--foreground)]">{data.title}</h3>
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">{data.summary}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      new Blob([calendarToCsv(data)], { type: "text/csv;charset=utf-8" }),
                      getSafeFilename(data.title, "csv")
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]"
                >
                  <Table2 className="h-3.5 w-3.5" />
                  Baixar CSV
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenPdf(
                      generateDocPdfBlob(asDoc, "CALENDÁRIO EDITORIAL"),
                      getSafeFilename(data.title, "pdf"),
                      data.title
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--primary)] bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--primary)]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Abrir PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      generateDocPdfBlob(asDoc, "CALENDÁRIO EDITORIAL"),
                      getSafeFilename(data.title, "pdf")
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--primary-foreground)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Baixar PDF
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                  <tr>
                    <th className="py-2.5 pr-3 font-semibold">Dia</th>
                    <th className="py-2.5 pr-3 font-semibold">Formato</th>
                    <th className="py-2.5 pr-3 font-semibold">Pilar</th>
                    <th className="py-2.5 pr-3 font-semibold">Tema / Gancho</th>
                    <th className="py-2.5 font-semibold">CTA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {data.entries.map((e) => (
                    <tr key={e.day} className="align-top">
                      <td className="py-3 pr-3 font-mono-tech font-semibold text-[var(--primary)]">
                        {String(e.day).padStart(2, "0")}
                      </td>
                      <td className="py-3 pr-3 text-[var(--foreground)]">{e.format}</td>
                      <td className="py-3 pr-3 text-[var(--muted-foreground)]">{e.pillar}</td>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-[var(--foreground)]">{e.headline}</p>
                        <p className="mt-0.5 text-[var(--muted-foreground)]">{e.hook}</p>
                      </td>
                      <td className="py-3 text-[var(--muted-foreground)]">{e.cta}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* STRUCTURED TOOLS */}
      {[
        "copy",
        "prompt",
        "voice",
        "course",
        "article",
        "research",
        "ads",
        "social",
        "newsletter",
        "proposal",
        "quiz",
        "checklist",
        "business",
      ].includes(tool) &&
        Boolean(result) &&
        Array.isArray((result as StructuredToolData).sections) &&
        (() => {
          const data = result as StructuredToolData;
          return (
            <div className="ai-glass space-y-5 rounded-3xl border border-[var(--border)] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                <div>
                  <h3 className="font-display text-xl font-bold text-[var(--foreground)]">{data.title}</h3>
                  <p className="mt-1 text-xs text-[var(--muted-foreground)]">{data.summary}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {tool === "voice" && (
                    <>
                      <button
                        type="button"
                        onClick={() => toggleSpeech(data.readyToCopy || data.sections.map((s) => s.content).join(". "))}
                        className="ai-btn-glow inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white"
                      >
                        {loadingVoice ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : speaking ? (
                          <Square className="h-3.5 w-3.5" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        {loadingVoice
                          ? "Gerando áudio neural..."
                          : speaking
                          ? "Parar voz"
                          : `Ouvir (${findVoicePersona(voicePersonaId).name})`}
                      </button>
                      {voiceWavUrl && (
                        <button
                          type="button"
                          onClick={() => downloadVoiceWav(voiceWavUrl, getSafeFilename(data.title, "wav"))}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--ai-cyan)] bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--primary)] hover:opacity-90"
                        >
                          <Download className="h-3.5 w-3.5" />
                          .WAV
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(
                        new Blob([structuredToMarkdown(data)], { type: "text/markdown;charset=utf-8" }),
                        getSafeFilename(data.title, "md")
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]"
                  >
                    <FileCode className="h-3.5 w-3.5" />
                    .MD
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(
                        new Blob([data.readyToCopy], { type: "text/plain;charset=utf-8" }),
                        getSafeFilename(data.title, "txt")
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    .TXT
                  </button>
                  {["article", "checklist", "proposal", "newsletter", "copy", "course", "research", "quiz"].includes(tool) && (
                    <button
                      type="button"
                      onClick={() =>
                        downloadBlob(
                          new Blob([structuredToHtml(data)], { type: "text/html;charset=utf-8" }),
                          getSafeFilename(data.title, "html")
                        )
                      }
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]"
                    >
                      <FileCode className="h-3.5 w-3.5" />
                      .HTML
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => copyText(data.readyToCopy, "ready")}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]"
                  >
                    {copied === "ready" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied === "ready" ? "Copiado" : "Copiar texto"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPdf(
                        generateDocPdfBlob(data, tool.toUpperCase()),
                        getSafeFilename(data.title, "pdf"),
                        data.title
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--primary)] bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--primary)]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Abrir PDF
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(
                        generateDocPdfBlob(data, tool.toUpperCase()),
                        getSafeFilename(data.title, "pdf")
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--primary-foreground)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Baixar PDF
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {data.sections.map((sec, idx) => (
                  <div key={idx} className="rounded-2xl bg-[var(--muted)] p-5">
                    <h4 className="font-display text-base font-bold text-[var(--foreground)]">
                      {sec.heading}
                    </h4>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[var(--muted-foreground)]">
                      {sec.content}
                    </p>
                    {sec.bullets && sec.bullets.length > 0 && (
                      <ul className="mt-2 space-y-1 text-sm text-[var(--foreground)]">
                        {sec.bullets.map((b, i) => (
                          <li key={i}>• {b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4">
                <p className="text-xs font-semibold text-[var(--primary)]">Versão pronta para copiar</p>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-sm leading-relaxed text-[var(--foreground)]">
                  {data.readyToCopy}
                </pre>
              </div>
            </div>
          );
        })()}
    </div>
  );
}
