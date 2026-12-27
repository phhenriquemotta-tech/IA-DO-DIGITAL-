import { useEffect, useState } from "react";
import { Check, Copy, Download, Image as ImageIcon, Loader2, Sparkles } from "lucide-react";
import type { GenerationProfileId, ImageArtData } from "../types/studio";
import { exportSvgAsPng } from "../lib/media";
import { downloadBlob, getSafeFilename } from "../lib/pdf";
import { safeFetchJson } from "../lib/api";
import { AiScannerOverlay } from "./fx/AiScannerOverlay";

interface ImageStudioProps {
  initialData?: ImageArtData | null;
  onSaved: (art: ImageArtData) => void;
}

const STYLES = [
  "Realista Fotográfico",
  "Publicitário / Campanha",
  "Ilustração Editorial",
  "Personagem Fictício",
  "Estilo 3D Render",
  "Cinematográfico",
  "Artístico Contemporâneo",
  "Profissional / Corporativo",
  "Divulgação / Social Media",
  "Fundo / Wallpaper",
  "Miniatura (Thumbnail)",
  "Cartaz / Pôster",
  "Banner Digital",
  "Convite Personalizado",
  "Cyber Neon Ultra",
  "Minimalista Editorial",
];

export function ImageStudio({ initialData, onSaved }: ImageStudioProps) {
  const [prompt, setPrompt] = useState(initialData?.promptPt || "");
  const [style, setStyle] = useState(initialData?.style || STYLES[0]);
  const [format, setFormat] = useState<"1:1" | "16:9" | "9:16" | "4:5">(
    (initialData?.format as "1:1" | "16:9" | "9:16" | "4:5") || "16:9",
  );
  const [referenceNotes, setReferenceNotes] = useState("");
  const [lighting, setLighting] = useState("Luz de estúdio difusa");
  const [composition, setComposition] = useState("Centralizada equilibrada");
  const [targetEngine, setTargetEngine] = useState("Multi-IA (Midjourney / Flux / Imagen / ChatGPT)");
  const [profile, setProfile] = useState<GenerationProfileId>("sol");
  const [loading, setLoading] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [error, setError] = useState("");
  const [art, setArt] = useState<ImageArtData | null>(initialData ?? null);
  const [copiedKey, setCopiedKey] = useState("");

  useEffect(() => {
    if (!initialData) return;
    setPrompt(initialData.promptPt || "");
    if (initialData.style) setStyle(initialData.style);
    if (
      initialData.format === "1:1" ||
      initialData.format === "16:9" ||
      initialData.format === "9:16" ||
      initialData.format === "4:5"
    ) {
      setFormat(initialData.format);
    }
    setArt(initialData.svgCode ? initialData : null);
  }, [initialData]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) {
      setError("Descreva a arte ou imagem desejada.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await safeFetchJson<Omit<ImageArtData, "id">>("/api/ai/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: prompt.trim(),
          style,
          format,
          referenceNotes: referenceNotes.trim(),
          lighting,
          composition,
          targetEngine,
          profile,
        }),
      });
      const item: ImageArtData = { ...data, id: `art-${Date.now()}` };
      setArt(item);
      onSaved(item);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao conectar com a IA.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(""), 1600);
    } catch {
      // Ignore
    }
  };

  const handleDownloadPng = async () => {
    if (!art) return;
    try {
      await exportSvgAsPng(art.svgCode, art.viewBox, getSafeFilename(art.title, "png"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao exportar PNG.");
    }
  };

  const handleDownloadSvg = () => {
    if (!art) return;
    downloadBlob(
      new Blob([art.svgCode], { type: "image/svg+xml;charset=utf-8" }),
      getSafeFilename(art.title, "svg")
    );
  };

  const handleDownloadJpg = async () => {
    if (!art) return;
    try {
      const parts = (art.viewBox || "0 0 1024 1024").split(/\s+/).map(Number);
      const width = parts[2] || 1024;
      const height = parts[3] || 1024;
      const svgBlob = new Blob([art.svgCode], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);
      await new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            URL.revokeObjectURL(url);
            reject(new Error("Canvas indisponível."));
            return;
          }
          ctx.fillStyle = "#0F172A";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => {
              URL.revokeObjectURL(url);
              if (!blob) {
                reject(new Error("Falha ao gerar JPG."));
                return;
              }
              downloadBlob(blob, getSafeFilename(art.title, "jpg"));
              resolve();
            },
            "image/jpeg",
            0.92
          );
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error("Não foi possível converter a arte para JPG."));
        };
        img.src = url;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao exportar JPG.");
    }
  };

  const previewDataUri = art
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(art.svgCode)}`
    : "";

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleGenerate}
        className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--primary)]">
              <ImageIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--foreground)]">
                Artes e Imagens IA
              </h2>
              <p className="text-xs text-[var(--muted-foreground)]">
                Arte vetorial em alta resolução com download em PNG, SVG e prompt profissional pronto
              </p>
            </div>
          </div>
          <span className="font-mono-tech text-xs text-[var(--primary)]">Ilimitado</span>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="image-prompt" className="block text-sm font-semibold text-[var(--foreground)]">
                Descrição da imagem
              </label>
              <button
                type="button"
                disabled={enhancing || !prompt.trim()}
                onClick={async () => {
                  setEnhancing(true);
                  setError("");
                  try {
                    const data = await safeFetchJson<{ enhanced: string }>("/api/ai/enhance", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ text: prompt.trim(), tool: "arte digital e ilustração vetorial", language: "pt-BR" }),
                    });
                    if (data.enhanced) setPrompt(data.enhanced);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Erro ao aprimorar descrição.");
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
              id="image-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              placeholder="Ex: Emblema tecnológico em azul cobalto e prata representando inteligência digital e futuro..."
              className="mt-2 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-4 py-3 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--primary)] focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="image-style" className="block text-xs font-semibold text-[var(--foreground)]">
                Estilo visual
              </label>
              <select
                id="image-style"
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
              >
                {STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="image-format" className="block text-xs font-semibold text-[var(--foreground)]">
                Formato
              </label>
              <select
                id="image-format"
                value={format}
                onChange={(e) => setFormat(e.target.value as "1:1" | "16:9" | "9:16" | "4:5")}
                className="mt-1.5 w-full rounded-lg border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
              >
                <option value="16:9">Horizontal (16:9)</option>
                <option value="1:1">Quadrado (1:1)</option>
                <option value="4:5">Feed Retrato (4:5)</option>
                <option value="9:16">Vertical / Stories (9:16)</option>
              </select>
            </div>

            <div>
              <label htmlFor="image-ref" className="block text-xs font-semibold text-[var(--foreground)]">
                Referência / cores (opcional)
              </label>
              <input
                id="image-ref"
                type="text"
                value={referenceNotes}
                onChange={(e) => setReferenceNotes(e.target.value)}
                placeholder="Ex: Azul royal, prata e branco"
                className="mt-1.5 w-full rounded-lg border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="image-lighting" className="block text-xs font-semibold text-[var(--foreground)]">
                Iluminação
              </label>
              <select
                id="image-lighting"
                value={lighting}
                onChange={(e) => setLighting(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
              >
                <option value="Luz de estúdio difusa">Luz de estúdio difusa</option>
                <option value="Rim light dramática">Rim light dramática</option>
                <option value="Neon suave futurista">Neon suave futurista</option>
                <option value="Luz natural dourada">Luz natural dourada</option>
                <option value="Contraste alto editorial">Contraste alto editorial</option>
              </select>
            </div>

            <div>
              <label htmlFor="image-composition" className="block text-xs font-semibold text-[var(--foreground)]">
                Composição
              </label>
              <select
                id="image-composition"
                value={composition}
                onChange={(e) => setComposition(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
              >
                <option value="Centralizada equilibrada">Centralizada equilibrada</option>
                <option value="Regra dos terços">Regra dos terços</option>
                <option value="Simetria geométrica">Simetria geométrica</option>
                <option value="Espaço negativo limpo">Espaço negativo limpo</option>
                <option value="Diagonal dinâmica">Diagonal dinâmica</option>
              </select>
            </div>

            <div>
              <label htmlFor="image-engine" className="block text-xs font-semibold text-[var(--foreground)]">
                Formatação do prompt
              </label>
              <select
                id="image-engine"
                value={targetEngine}
                onChange={(e) => setTargetEngine(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
              >
                <option value="Multi-IA (Midjourney / Flux / Imagen / ChatGPT)">Multi-IA (todos os estilos)</option>
                <option value="Midjourney v6/v7">Estilo Midjourney</option>
                <option value="Flux Pro">Estilo Flux Pro</option>
                <option value="Imagen / Nano Banana">Estilo Imagen / Nano Banana</option>
                <option value="ChatGPT / DALL-E">Estilo ChatGPT / DALL-E</option>
              </select>
            </div>

            <div>
              <label htmlFor="image-profile" className="block text-xs font-semibold text-[var(--foreground)]">
                Estilo criativo da IA
              </label>
              <select
                id="image-profile"
                value={profile}
                onChange={(e) => setProfile(e.target.value as GenerationProfileId)}
                className="mt-1.5 w-full rounded-lg border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
              >
                <option value="sol">Sol — Ousado & Cinematográfico</option>
                <option value="luna">Luna — Minimalista & Limpo</option>
                <option value="gemini">Gemini Cinema (Alto impacto)</option>
                <option value="editorial">Editorial Sofisticado</option>
                <option value="impacto">Alta Conversão (Ads/Post)</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end border-t border-[var(--border)] pt-4">
            <button
              type="submit"
              disabled={loading}
              className="ai-btn-glow inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Gerando arte...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Criar Arte
                </>
              )}
            </button>
          </div>

          {error && (
            <p className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </p>
          )}
        </div>
      </form>

      <AiScannerOverlay
        active={loading}
        label="Gerando arte com I.A..."
        sublabel="Criando ilustração, paleta e direção visual real."
      />

      {art && (
        <div className="grid gap-6 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-slate-950">
              <img
                src={previewDataUri}
                alt={art.title}
                className="max-h-[520px] w-full object-contain"
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)]"
              >
                <Download className="h-4 w-4" />
                Baixar PNG
              </button>
              <button
                type="button"
                onClick={handleDownloadJpg}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--background)] px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--muted)]"
              >
                <Download className="h-4 w-4" />
                Baixar JPG
              </button>
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--background)] px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--muted)]"
              >
                <Download className="h-4 w-4" />
                Baixar SVG
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadBlob(
                    new Blob(
                      [
                        `${art.title}\nEstilo: ${art.style} · Formato: ${art.format}\nPaleta: ${(art.palette ?? []).join(", ")}\n\nPrompt (PT):\n${art.promptPt}\n\nPrompt (EN):\n${art.promptEn}\n\nPrompt Negativo:\n${art.negativePrompt}`,
                      ],
                      { type: "text/plain;charset=utf-8" }
                    ),
                    getSafeFilename(`${art.title}-prompts`, "txt")
                  )
                }
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--background)] px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--muted)]"
              >
                <Download className="h-4 w-4" />
                Prompts .TXT
              </button>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <div>
              <p className="font-mono-tech text-xs text-[var(--primary)]">
                {art.style} · {art.format}
              </p>
              <h3 className="mt-1 font-display text-xl font-bold text-[var(--foreground)]">
                {art.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted-foreground)]">
                {art.artDirectionNotes}
              </p>
            </div>

            {art.palette?.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-[var(--foreground)]">Paleta extraída</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {art.palette.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => handleCopy(hex, hex)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] px-2 py-1 font-mono-tech text-xs text-[var(--foreground)]"
                    >
                      <span
                        className="h-3 w-3 rounded-sm border border-black/15"
                        style={{ backgroundColor: hex }}
                      />
                      {copiedKey === hex ? "Copiado" : hex}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--foreground)]">Prompt otimizado (EN)</span>
                <button
                  type="button"
                  onClick={() => handleCopy(art.promptEn, "en")}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--primary)]"
                >
                  {copiedKey === "en" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === "en" ? "Copiado" : "Copiar"}
                </button>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted-foreground)]">
                {art.promptEn}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--foreground)]">Prompt em Português</span>
                <button
                  type="button"
                  onClick={() => handleCopy(art.promptPt, "pt")}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--primary)]"
                >
                  {copiedKey === "pt" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === "pt" ? "Copiado" : "Copiar"}
                </button>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted-foreground)]">
                {art.promptPt}
              </p>
            </div>

            {art.negativePrompt && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--foreground)]">Prompt Negativo</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(art.negativePrompt, "neg")}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--primary)]"
                  >
                    {copiedKey === "neg" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedKey === "neg" ? "Copiado" : "Copiar"}
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--muted-foreground)]">
                  {art.negativePrompt}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
