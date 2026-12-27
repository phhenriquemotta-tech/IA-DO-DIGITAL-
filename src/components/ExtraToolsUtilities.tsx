import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, FolderInput, Loader2, QrCode, RefreshCw, Save, Sparkles, Upload } from "lucide-react";
import type { LibraryItem } from "../types/studio";
import { downloadBlob } from "../lib/pdf";
import { safeFetchJson } from "../lib/api";

export function QrBarcodeTool({ onSaveToLibrary }: { onSaveToLibrary: (item: LibraryItem) => void }) {
  const [content, setContent] = useState("https://phdigitalartes.com.br");
  const [mode, setMode] = useState<"qr" | "barcode">("qr");
  const [fgColor, setFgColor] = useState("#0b3ba8");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const barcodeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (mode === "qr") {
      QRCode.toDataURL(content || " ", {
        width: 512,
        margin: 2,
        color: { dark: fgColor, light: bgColor },
      })
        .then(setQrDataUrl)
        .catch(() => setQrDataUrl(""));
    } else if (barcodeCanvasRef.current) {
      const c = barcodeCanvasRef.current;
      c.width = 640;
      c.height = 220;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, c.width, c.height);
      const raw = (content || "PHDIGITAL").slice(0, 32);
      let x = 36;
      const barMaxW = c.width - 72;
      const totalModules = raw.length * 8 + 12;
      const modW = Math.max(1.5, barMaxW / totalModules);
      ctx.fillStyle = fgColor;
      // Guard bars
      [1, 0, 1].forEach((b) => {
        if (b) ctx.fillRect(x, 24, modW, 136);
        x += modW * 1.3;
      });
      for (let i = 0; i < raw.length; i++) {
        const code = raw.charCodeAt(i);
        for (let bit = 0; bit < 7; bit++) {
          if ((code >> bit) & 1) {
            ctx.fillRect(x, 24, modW, 128);
          }
          x += modW;
        }
        x += modW * 0.4;
      }
      [1, 0, 1].forEach((b) => {
        if (b) ctx.fillRect(x, 24, modW, 136);
        x += modW * 1.3;
      });
      ctx.font = "bold 18px monospace";
      ctx.textAlign = "center";
      ctx.fillText(raw, c.width / 2, 192);
    }
  }, [content, mode, fgColor, bgColor]);

  const activeUrl =
    mode === "qr" ? qrDataUrl : barcodeCanvasRef.current?.toDataURL("image/png") || "";

  const handleDownload = () => {
    if (!activeUrl) return;
    const a = document.createElement("a");
    a.href = activeUrl;
    a.download = mode === "qr" ? "qrcode-ph.png" : "codigo-barras-ph.png";
    a.click();
  };

  return (
    <div className="grid gap-6 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-6">
        <div className="flex items-center gap-2">
          <QrCode className="h-5 w-5 text-[#0b3ba8]" />
          <h2 className="font-display text-lg font-extrabold text-[var(--foreground)]">
            Gerador de QR Code & Código de Barras
          </h2>
        </div>
        <div className="flex gap-2">
          {(["qr", "barcode"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold ${
                mode === m ? "bg-[#0b3ba8] text-white" : "border border-[var(--border)] bg-[var(--background)]"
              }`}
            >
              {m === "qr" ? "QR Code" : "Código de Barras"}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Link, WhatsApp, PIX ou código numérico..."
          className="w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3.5 py-2.5 text-sm"
        />
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs font-semibold">
            Cor dos módulos
            <input type="color" value={fgColor} onChange={(e) => setFgColor(e.target.value)} className="mt-1 block h-9 w-full cursor-pointer rounded-lg" />
          </label>
          <label className="text-xs font-semibold">
            Cor de fundo
            <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="mt-1 block h-9 w-full cursor-pointer rounded-lg" />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-2.5 text-xs font-bold text-white"
          >
            <Download className="h-3.5 w-3.5" /> Baixar PNG
          </button>
          <button
            type="button"
            onClick={() => {
              if (!activeUrl) return;
              onSaveToLibrary({
                id: `qr-${Date.now()}`,
                kind: "image",
                title: `${mode === "qr" ? "QR Code" : "Código"}: ${content.slice(0, 28)}`,
                subtitle: "Gerado na Central de Ferramentas",
                createdAt: new Date().toISOString(),
                payload: { dataUrl: activeUrl },
              });
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] px-4 py-2.5 text-xs font-bold"
          >
            <Save className="h-3.5 w-3.5" /> Salvar na Biblioteca
          </button>
        </div>
      </div>

      <div className="flex items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6 lg:col-span-6">
        {mode === "qr" && qrDataUrl ? (
          <img src={qrDataUrl} alt="QR Code gerado" className="h-60 w-60 rounded-xl shadow-sm" />
        ) : (
          <canvas ref={barcodeCanvasRef} className="max-w-full rounded-xl shadow-sm" />
        )}
      </div>
    </div>
  );
}

export function OcrExtractorTool() {
  const [imgUrl, setImgUrl] = useState("");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setImgUrl(String(reader.result || ""));
    reader.readAsDataURL(f);
  };

  const handleExtract = async () => {
    if (!imgUrl) return;
    setLoading(true);
    setError("");
    try {
      const mimeMatch = imgUrl.match(/^data:([^;]+);base64,/);
      const res = await safeFetchJson<{ text: string }>("/api/ai/ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: imgUrl, mimeType: mimeMatch?.[1] || "image/png" }),
      });
      setText(res.text || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao extrair texto da imagem.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid gap-6 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-5">
        <h2 className="font-display text-lg font-extrabold text-[var(--foreground)]">
          Extrator de Texto de Imagens (OCR IA)
        </h2>
        <p className="text-xs text-[var(--muted-foreground)]">
          Envie foto de documento, print, cartaz ou anotação e a IA extrai o texto editável na hora.
        </p>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#0b3ba8] bg-[#dfeefd] px-4 py-2.5 text-xs font-bold text-[#0b3ba8]">
          <Upload className="h-3.5 w-3.5" /> Selecionar Imagem
          <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
        </label>
        {imgUrl && <img src={imgUrl} alt="Imagem para OCR" className="max-h-56 rounded-2xl border border-[var(--border)] object-contain" />}
        <button
          type="button"
          disabled={loading || !imgUrl}
          onClick={() => void handleExtract()}
          className="ai-btn-glow inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold text-white disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {loading ? "Lendo imagem..." : "Extrair Texto com IA"}
        </button>
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
      <div className="space-y-3 lg:col-span-7">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold">Texto Extraído</span>
          {text && (
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(text);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1500);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-1 text-xs font-semibold"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copiado" : "Copiar"}
            </button>
          )}
        </div>
        <textarea
          rows={11}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="O texto extraído aparecerá aqui para você copiar ou editar..."
          className="w-full rounded-2xl border border-[var(--input)] bg-[var(--background)] p-4 text-sm"
        />
      </div>
    </div>
  );
}

export function PaletteFontsTool() {
  const [seedHex, setSeedHex] = useState("#0b3ba8");
  const [copiedHex, setCopiedHex] = useState("");
  const PRESET_FONTS = [
    { display: "Manrope", body: "Inter", style: "Tech & SaaS Moderno" },
    { display: "Playfair Display", body: "DM Sans", style: "Editorial Luxo" },
    { display: "Montserrat", body: "Open Sans", style: "Publicidade & Varejo" },
    { display: "Poppins", body: "Roboto", style: "Digital & Educação" },
  ];

  const hexToRgb = (hex: string) => {
    const clean = hex.replace("#", "");
    return [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)];
  };
  const rgbToHex = (r: number, g: number, b: number) =>
    "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");

  const [r, g, b] = hexToRgb(seedHex);
  const palette = [
    { label: "Principal", hex: seedHex },
    { label: "Escuro", hex: rgbToHex(r * 0.45, g * 0.45, b * 0.55) },
    { label: "Suave", hex: rgbToHex(r + (255 - r) * 0.85, g + (255 - g) * 0.85, b + (255 - b) * 0.85) },
    { label: "Complementar", hex: rgbToHex(255 - r * 0.65, 255 - g * 0.45, 255 - b * 0.35) },
    { label: "Neutra Clara", hex: "#F4F8FD" },
  ];

  return (
    <div className="space-y-6 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[var(--foreground)]">
            Gerador de Paletas & Combinações de Fontes
          </h2>
          <p className="text-xs text-[var(--muted-foreground)]">Escolha uma cor base para gerar paleta harmônica com códigos HEX.</p>
        </div>
        <div className="flex items-center gap-2">
          <input type="color" value={seedHex} onChange={(e) => setSeedHex(e.target.value)} className="h-9 w-12 cursor-pointer rounded-lg" />
          <button
            type="button"
            onClick={() => setSeedHex(`#${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0")}`)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-bold"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Sortear
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {palette.map((sw) => (
          <button
            key={sw.label}
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(sw.hex);
              setCopiedHex(sw.hex);
              window.setTimeout(() => setCopiedHex(""), 1400);
            }}
            className="cursor-pointer overflow-hidden rounded-2xl border border-[var(--border)] text-left"
          >
            <div className="h-20 w-full" style={{ backgroundColor: sw.hex }} />
            <div className="p-2.5 text-xs">
              <p className="font-bold">{sw.label}</p>
              <p className="font-mono-tech text-[11px] text-[#0b3ba8]">
                {copiedHex === sw.hex ? "Copiado!" : sw.hex.toUpperCase()}
              </p>
            </div>
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {PRESET_FONTS.map((f) => (
          <div key={f.display} className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4">
            <p className="font-mono-tech text-[10px] font-bold uppercase text-[#0b3ba8]">{f.style}</p>
            <p className="mt-1 text-base font-extrabold">Título: {f.display}</p>
            <p className="text-xs text-[var(--muted-foreground)]">Corpo do texto: {f.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DimensionsCalculatorTool() {
  const [width, setWidth] = useState(1080);
  const [height, setHeight] = useState(1350);
  const [targetW, setTargetW] = useState(1920);
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(Math.max(1, width), Math.max(1, height));
  const propH = Math.round((targetW * height) / Math.max(1, width));

  const FORMATS = [
    { name: "Instagram Feed Retrato (4:5)", w: 1080, h: 1350 },
    { name: "Instagram Quadrado (1:1)", w: 1080, h: 1080 },
    { name: "Stories / Reels / TikTok (9:16)", w: 1080, h: 1920 },
    { name: "YouTube Thumbnail / HD (16:9)", w: 1920, h: 1080 },
    { name: "Banner Site Hero", w: 1440, h: 600 },
    { name: "Capa Ebook / A4 Digital", w: 1414, h: 2000 },
  ];

  return (
    <div className="space-y-5 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6">
      <h2 className="font-display text-lg font-extrabold text-[var(--foreground)]">
        Calculadora de Dimensões & Proporções
      </h2>
      <div className="flex flex-wrap gap-2">
        {FORMATS.map((f) => (
          <button
            key={f.name}
            type="button"
            onClick={() => {
              setWidth(f.w);
              setHeight(f.h);
            }}
            className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-xs font-semibold hover:border-[#0b3ba8]"
          >
            {f.name} ({f.w}×{f.h})
          </button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="text-xs font-semibold">
          Largura Base (px)
          <input type="number" value={width} onChange={(e) => setWidth(Number(e.target.value) || 1)} className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm font-mono-tech" />
        </label>
        <label className="text-xs font-semibold">
          Altura Base (px)
          <input type="number" value={height} onChange={(e) => setHeight(Number(e.target.value) || 1)} className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm font-mono-tech" />
        </label>
        <label className="text-xs font-semibold">
          Nova Largura Desejada (px)
          <input type="number" value={targetW} onChange={(e) => setTargetW(Number(e.target.value) || 1)} className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm font-mono-tech" />
        </label>
      </div>
      <div className="grid gap-3 rounded-2xl bg-[#f4f8fd] p-4 dark:bg-[var(--muted)] sm:grid-cols-2">
        <p className="text-xs">
          Proporção exata: <strong className="font-mono-tech text-[#0b3ba8]">{Math.round(width / d)}:{Math.round(height / d)}</strong>
        </p>
        <p className="text-xs">
          Dimensão proporcional: <strong className="font-mono-tech text-[#0b3ba8]">{targetW} × {propH} px</strong>
        </p>
      </div>
    </div>
  );
}

export function WatermarkTool({ onSaveToLibrary }: { onSaveToLibrary: (item: LibraryItem) => void }) {
  const [imgUrl, setImgUrl] = useState("");
  const [markText, setMarkText] = useState("PH DIGITAL ARTES");
  const [opacity, setOpacity] = useState(0.35);
  const [frameMode, setFrameMode] = useState<"none" | "card" | "device">("card");
  const [resultUrl, setResultUrl] = useState("");

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => setImgUrl(String(r.result || ""));
    r.readAsDataURL(f);
  };

  useEffect(() => {
    if (!imgUrl) return;
    const img = new Image();
    img.onload = () => {
      const pad = frameMode === "none" ? 0 : 60;
      const canvas = document.createElement("canvas");
      canvas.width = img.width + pad * 2;
      canvas.height = img.height + pad * 2;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      if (frameMode !== "none") {
        ctx.fillStyle = frameMode === "device" ? "#0f172a" : "#e2ecf8";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(pad - 12, pad - 12, img.width + 24, img.height + 24);
      }
      ctx.drawImage(img, pad, pad);
      if (markText.trim()) {
        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#081120";
        ctx.lineWidth = 3;
        ctx.font = `bold ${Math.max(22, Math.round(img.width / 18))}px sans-serif`;
        ctx.textAlign = "center";
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(-0.35);
        ctx.strokeText(markText, 0, 0);
        ctx.fillText(markText, 0, 0);
        ctx.restore();
      }
      setResultUrl(canvas.toDataURL("image/png"));
    };
    img.src = imgUrl;
  }, [imgUrl, markText, opacity, frameMode]);

  return (
    <div className="grid gap-6 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-5">
        <h2 className="font-display text-lg font-extrabold text-[var(--foreground)]">
          Gerador de Marca d'Água & Mockups
        </h2>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#0b3ba8] bg-[#dfeefd] px-4 py-2 text-xs font-bold text-[#0b3ba8]">
          <Upload className="h-3.5 w-3.5" /> Enviar Arte / Foto
          <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
        </label>
        <input type="text" value={markText} onChange={(e) => setMarkText(e.target.value)} placeholder="Texto da marca d'água..." className="w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm" />
        <label className="block text-xs font-semibold">
          Opacidade ({Math.round(opacity * 100)}%)
          <input type="range" min={0.1} max={0.9} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="mt-1 w-full accent-[#0b3ba8]" />
        </label>
        <select value={frameMode} onChange={(e) => setFrameMode(e.target.value as "none" | "card" | "device")} className="w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-xs font-bold">
          <option value="card">Mockup Moldura Studio</option>
          <option value="device">Mockup Tela Escura</option>
          <option value="none">Apenas Marca d'Água</option>
        </select>
        {resultUrl && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                fetch(resultUrl)
                  .then((r) => r.blob())
                  .then((b) => downloadBlob(b, "arte-protegida-ph.png"));
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white"
            >
              <Download className="h-3.5 w-3.5" /> Baixar PNG
            </button>
            <button
              type="button"
              onClick={() =>
                onSaveToLibrary({
                  id: `wm-${Date.now()}`,
                  kind: "photo_edit",
                  title: `Mockup ${markText || "Arte"}`,
                  subtitle: "Marca d'água / Mockup",
                  createdAt: new Date().toISOString(),
                  payload: { dataUrl: resultUrl },
                })
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-bold"
            >
              <Save className="h-3.5 w-3.5" /> Salvar
            </button>
          </div>
        )}
      </div>
      <div className="flex items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4 lg:col-span-7">
        {resultUrl ? (
          <img src={resultUrl} alt="Resultado com marca d'água" className="max-h-72 rounded-xl object-contain" />
        ) : (
          <p className="text-xs text-[var(--muted-foreground)]">Envie uma imagem para visualizar o mockup e a marca d'água.</p>
        )}
      </div>
    </div>
  );
}

export function FileOrganizerTool({
  libraryItems,
  onMoveFolder,
}: {
  libraryItems: LibraryItem[];
  onMoveFolder: (id: string, folder: string) => void;
}) {
  const FOLDERS = ["Geral", "Empresas", "Redes Sociais", "Ebooks & Textos", "Vídeos", "Favoritos"];
  return (
    <div className="space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6">
      <div className="flex items-center gap-2">
        <FolderInput className="h-5 w-5 text-[#0b3ba8]" />
        <h2 className="font-display text-lg font-extrabold text-[var(--foreground)]">
          Organizador de Arquivos da Biblioteca
        </h2>
      </div>
      <p className="text-xs text-[var(--muted-foreground)]">
        Classifique suas criações em pastas organizadas na Minha Biblioteca.
      </p>
      {libraryItems.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--muted-foreground)]">
          Nenhum arquivo salvo na sua Biblioteca ainda.
        </p>
      ) : (
        <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
          {libraryItems.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 text-xs">
              <div>
                <p className="font-bold text-[var(--foreground)]">{item.title}</p>
                <p className="text-[11px] text-[var(--muted-foreground)]">{item.kind}</p>
              </div>
              <select
                value={item.folder || "Geral"}
                onChange={(e) => onMoveFolder(item.id, e.target.value)}
                className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-xs font-semibold"
              >
                {FOLDERS.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
