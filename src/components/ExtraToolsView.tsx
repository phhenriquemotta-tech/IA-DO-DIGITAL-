import { useEffect, useRef, useState } from "react";
import { jsPDF } from "jspdf";
import {
  Captions,
  Download,
  Eye,
  FileAudio,
  Film,
  FolderInput,
  Image as ImageIcon,
  Layers,
  Loader2,
  Mic,
  Palette,
  QrCode,
  RefreshCw,
  Ruler,
  Save,
  ScanText,
  Scissors,
  Shield,
  Sparkles,
  Square,
  Trash2,
  Type,
  Upload,
  Wand2,
} from "lucide-react";
import type {
  BrandKitData,
  HandoffMediaPayload,
  LibraryItem,
  SubtitleSegment,
} from "../types/studio";
import { removeImageBackground } from "../lib/imageProcessor";
import { audioBufferToWavBlob } from "../lib/media";
import { downloadBlob, getSafeFilename } from "../lib/pdf";
import { deleteBrandKit, saveBrandKit } from "../lib/projectStorage";
import { safeFetchJson } from "../lib/api";
import {
  DimensionsCalculatorTool,
  FileOrganizerTool,
  OcrExtractorTool,
  PaletteFontsTool,
  QrBarcodeTool,
  WatermarkTool,
} from "./ExtraToolsUtilities";

interface ExtraToolsViewProps {
  ownerId: string;
  brandKits: BrandKitData[];
  libraryItems?: LibraryItem[];
  onMoveFolder?: (id: string, folder: string) => void;
  pendingHandoff: HandoffMediaPayload | null;
  onConsumeHandoff: () => void;
  onRefreshBrandKits: () => Promise<void>;
  onSaveToLibrary: (item: LibraryItem) => void;
  onHandoffMedia: (payload: HandoffMediaPayload) => void;
}

type ExtraTab =
  | "subtitles"
  | "audio"
  | "bg_remover"
  | "brand_kit"
  | "converter"
  | "thumbnail"
  | "qr_barcode"
  | "ocr"
  | "palettes"
  | "dimensions"
  | "watermark"
  | "organizer";

function toSrtTime(sec: number): string {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = Math.floor(s % 60);
  const ms = Math.round((s - Math.floor(s)) * 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

function getLibraryPreviewDataUrl(item: LibraryItem): string {
  if (!item?.payload || typeof item.payload !== "object") return "";
  const p = item.payload as Record<string, unknown>;
  if (typeof p.dataUrl === "string" && p.dataUrl.startsWith("data:image")) return p.dataUrl;
  if (typeof p.thumbnailDataUrl === "string" && p.thumbnailDataUrl.startsWith("data:image")) return p.thumbnailDataUrl;
  if (typeof p.coverImageDataUrl === "string" && p.coverImageDataUrl.startsWith("data:image")) return p.coverImageDataUrl;
  if (typeof p.imageDataUrl === "string" && p.imageDataUrl.startsWith("data:image")) return p.imageDataUrl;
  if (typeof p.svgCode === "string" && p.svgCode.includes("<svg")) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(p.svgCode)}`;
  }
  return "";
}

export function ExtraToolsView({
  ownerId,
  brandKits,
  libraryItems = [],
  onMoveFolder,
  pendingHandoff,
  onConsumeHandoff,
  onRefreshBrandKits,
  onSaveToLibrary,
  onHandoffMedia,
}: ExtraToolsViewProps) {
  const [tab, setTab] = useState<ExtraTab>("thumbnail");

  // --- 1. CENTRAL DE LEGENDAS ---
  const [segments, setSegments] = useState<SubtitleSegment[]>([
    { id: "seg-1", startSec: 0, endSec: 3.5, text: "Bem-vindo à nova era da criação digital." },
  ]);
  const [subTranscribing, setSubTranscribing] = useState(false);
  const [subStatus, setSubStatus] = useState("");
  const subUploadRef = useRef<HTMLInputElement | null>(null);

  // --- 2. ESTÚDIO DE ÁUDIO ---
  const [audioDataUrl, setAudioDataUrl] = useState("");
  const [audioTitle, setAudioTitle] = useState("Narração Tratada");
  const [audioDuration, setAudioDuration] = useState(0);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [noiseFilter, setNoiseFilter] = useState(true);
  const [voiceBoost, setVoiceBoost] = useState(true);
  const [recordingMic, setRecordingMic] = useState(false);
  const [audioProcessing, setAudioProcessing] = useState(false);
  const [ttsScript, setTtsScript] = useState("");
  const [ttsTone, setTtsTone] = useState("Profissional e claro");
  const [audioStatus, setAudioStatus] = useState("");
  const audioUploadRef = useRef<HTMLInputElement | null>(null);
  const micRecorderRef = useRef<MediaRecorder | null>(null);
  const micChunksRef = useRef<BlobPart[]>([]);

  // --- 3. REMOVEDOR DE FUNDO ---
  const [bgOriginalUrl, setBgOriginalUrl] = useState("");
  const [bgResultUrl, setBgResultUrl] = useState("");
  const [bgTolerance, setBgTolerance] = useState(44);
  const [bgFeather, setBgFeather] = useState(14);
  const [bgBackdrop, setBgBackdrop] = useState("transparent");
  const [bgBusy, setBgBusy] = useState(false);
  const bgUploadRef = useRef<HTMLInputElement | null>(null);

  // --- 4. KIT DE MARCA ---
  const [kitName, setKitName] = useState("Minha Marca Digital");
  const [kitTagline, setKitTagline] = useState("O melhor do digital em um só lugar");
  const [kitPrimary, setKitPrimary] = useState("#0B3BA8");
  const [kitSecondary, setKitSecondary] = useState("#DFEEFD");
  const [kitAccent, setKitAccent] = useState("#38BDF8");
  const [kitBg, setKitBg] = useState("#FFFFFF");
  const [kitDisplayFont, setKitDisplayFont] = useState("Manrope");
  const [kitBodyFont, setKitBodyFont] = useState("Inter");
  const [kitLogoUrl, setKitLogoUrl] = useState("");
  const [kitSaving, setKitSaving] = useState(false);
  const kitLogoInputRef = useRef<HTMLInputElement | null>(null);

  // --- 5. CONVERSOR DIGITAL + REDIMENSIONAR & COMPACTAR ---
  const [convKind, setConvKind] = useState<"image" | "audio" | "doc">("image");
  const [convTargetFmt, setConvTargetFmt] = useState<"png" | "jpeg" | "webp" | "pdf" | "wav" | "html" | "md">("webp");
  const [convResizeWidth, setConvResizeWidth] = useState<number>(0);
  const [convQuality, setConvQuality] = useState<number>(88);
  const [convDocText, setConvDocText] = useState("");
  const [convDocTitle, setConvDocTitle] = useState("Documento Digital");
  const [convBusy, setConvBusy] = useState(false);
  const [convStatus, setConvStatus] = useState("");
  const convFileRef = useRef<HTMLInputElement | null>(null);

  // --- 6. ESTÚDIO DE MINIATURAS (PRO) ---
  const [thumbFormat, setThumbFormat] = useState<"16:9" | "9:16" | "1:1" | "4:5">("16:9");
  const [thumbLayout, setThumbLayout] = useState<"split_right" | "split_left" | "centered" | "bottom_banner">("split_right");
  const [thumbTitle, setThumbTitle] = useState("COMO CRIAR COM IA EM 5 MINUTOS");
  const [thumbSubtitle, setThumbSubtitle] = useState("Passo a passo prático e resultado profissional");
  const [thumbBadge, setThumbBadge] = useState("NOVO MÉTODO");
  const [thumbFooterTag, setThumbFooterTag] = useState("@phdigitalartes");
  const [thumbBadgeStyle, setThumbBadgeStyle] = useState<"pill" | "slant" | "outline" | "square">("pill");
  const [thumbBgColor, setThumbBgColor] = useState("#081120");
  const [thumbGradColor, setThumbGradColor] = useState("#0B3BA8");
  const [thumbAccent, setThumbAccent] = useState("#F59E0B");
  const [thumbTitleColor, setThumbTitleColor] = useState("#FFFFFF");
  const [thumbStrokeColor, setThumbStrokeColor] = useState("#081120");
  const [thumbFont, setThumbFont] = useState<"Manrope" | "Impact" | "Georgia" | "Montserrat" | "Arial Black" | "Oswald">("Manrope");
  const [thumbFontScale, setThumbFontScale] = useState(100);
  const [thumbUppercase, setThumbUppercase] = useState(true);
  const [thumbTextStyleMode, setThumbTextStyleMode] = useState<"stroke" | "highlight_box" | "neon_glow" | "clean_shadow">("stroke");
  const [thumbStrokeWidth, setThumbStrokeWidth] = useState(10);
  const [thumbTextAlign, setThumbTextAlign] = useState<"auto" | "left" | "center" | "right">("auto");
  const [thumbTextOffsetY, setThumbTextOffsetY] = useState(0);
  const [thumbLineHeight, setThumbLineHeight] = useState(112);
  const [thumbHighlightLastLine, setThumbHighlightLastLine] = useState(true);
  const [thumbSubtitleBg, setThumbSubtitleBg] = useState(false);

  // Background image & scene layers
  const [thumbBgImageUrl, setThumbBgImageUrl] = useState("");
  const [thumbBgBlur, setThumbBgBlur] = useState(0);
  const [thumbBgOverlay, setThumbBgOverlay] = useState(45);
  const [thumbBgZoom, setThumbBgZoom] = useState(100);
  const [thumbBgPosX, setThumbBgPosX] = useState(0);
  const [thumbBgPosY, setThumbBgPosY] = useState(0);
  const [thumbBgEffect, setThumbBgEffect] = useState<"glow" | "grid" | "rays" | "bokeh" | "diagonal" | "spotlight" | "fire_sparks" | "clean">("rays");
  const [thumbVignette, setThumbVignette] = useState(45);

  // Stickers, Border Frame, Safe Area, Channel Logo
  const [thumbSticker, setThumbSticker] = useState<"none" | "play" | "fire" | "arrow" | "star" | "live" | "new" | "percent">("play");
  const [thumbBorderStyle, setThumbBorderStyle] = useState<"none" | "solid" | "glow" | "double">("none");
  const [thumbShowSafeGuide, setThumbShowSafeGuide] = useState(false);
  const [thumbChannelLogoUrl, setThumbChannelLogoUrl] = useState("");

  // Subject foreground photo
  const [thumbSubjectUrl, setThumbSubjectUrl] = useState("");
  const [thumbImgScale, setThumbImgScale] = useState(100);
  const [thumbImgOffsetX, setThumbImgOffsetX] = useState(0);
  const [thumbImgOffsetY, setThumbImgOffsetY] = useState(0);
  const [thumbImgFlipX, setThumbImgFlipX] = useState(false);
  const [thumbImgGlow, setThumbImgGlow] = useState(true);
  const [thumbImgOutline, setThumbImgOutline] = useState(false);
  const [thumbPanelSection, setThumbPanelSection] = useState<"all" | "bg" | "text" | "extras">("all");
  const [thumbLibTarget, setThumbLibTarget] = useState<"bg" | "subject" | "logo">("bg");

  const thumbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const thumbUploadRef = useRef<HTMLInputElement | null>(null);
  const thumbBgUploadRef = useRef<HTMLInputElement | null>(null);
  const thumbLogoUploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!pendingHandoff) return;
    if (pendingHandoff.target === "bg_remover" && pendingHandoff.dataUrl) {
      setTab("bg_remover");
      setBgOriginalUrl(pendingHandoff.dataUrl);
      setBgResultUrl("");
      onConsumeHandoff();
    } else if (pendingHandoff.target === "audio_studio" && pendingHandoff.dataUrl) {
      setTab("audio");
      setAudioDataUrl(pendingHandoff.dataUrl);
      setAudioTitle(pendingHandoff.title || "Áudio Importado");
      onConsumeHandoff();
    } else if (pendingHandoff.target === "thumbnail" && pendingHandoff.dataUrl) {
      setTab("thumbnail");
      setThumbSubjectUrl(pendingHandoff.dataUrl);
      onConsumeHandoff();
    }
  }, [pendingHandoff, onConsumeHandoff]);

  // Subtitles transcribe upload
  const handleTranscribeFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubTranscribing(true);
    setSubStatus("Transcrevendo áudio com IA...");
    try {
      const b64Url = await new Promise<string>((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(typeof r.result === "string" ? r.result : "");
        r.readAsDataURL(file);
      });
      const pure = b64Url.includes(",") ? b64Url.split(",")[1] : b64Url;
      const res = await safeFetchJson<{ segments: SubtitleSegment[]; fullText?: string }>("/api/ai/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioBase64: pure, mimeType: file.type || "audio/mp3", language: "pt-BR" }),
      });
      if (res.segments?.length) {
        setSegments(res.segments);
        setSubStatus(`${res.segments.length} blocos de legenda transcritos com sucesso.`);
      }
    } catch (err) {
      setSubStatus(err instanceof Error ? err.message : "Erro ao transcrever arquivo.");
    } finally {
      setSubTranscribing(false);
    }
    e.target.value = "";
  };

  const handleDownloadSubtitles = (ext: "srt" | "vtt" | "txt") => {
    let content = "";
    if (ext === "srt") {
      content = segments
        .map((s, idx) => `${idx + 1}\n${toSrtTime(s.startSec)} --> ${toSrtTime(s.endSec)}\n${s.text}\n`)
        .join("\n");
    } else if (ext === "vtt") {
      content = `WEBVTT\n\n${segments
        .map((s) => `${toSrtTime(s.startSec).replace(",", ".")} --> ${toSrtTime(s.endSec).replace(",", ".")}\n${s.text}\n`)
        .join("\n")}`;
    } else {
      content = segments.map((s) => s.text).join("\n");
    }
    downloadBlob(new Blob([content], { type: "text/plain;charset=utf-8" }), getSafeFilename("legendas-ia-digital", ext));
  };

  // Audio Studio helpers
  useEffect(() => {
    if (!audioDataUrl) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    let cancelled = false;
    const ctx = new AudioCtx();
    void fetch(audioDataUrl)
      .then((r) => r.arrayBuffer())
      .then((ab) => ctx.decodeAudioData(ab))
      .then((buf) => {
        if (!cancelled) {
          setAudioDuration(Number(buf.duration.toFixed(1)));
          setTrimStart(0);
          setTrimEnd(Number(buf.duration.toFixed(1)));
        }
      })
      .catch(() => undefined)
      .finally(() => {
        ctx.close().catch(() => undefined);
      });
    return () => {
      cancelled = true;
    };
  }, [audioDataUrl]);

  const handleToggleMic = async () => {
    if (recordingMic && micRecorderRef.current) {
      micRecorderRef.current.stop();
      setRecordingMic(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      micChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) micChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(micChunksRef.current, { type: "audio/webm" });
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") {
            setAudioDataUrl(reader.result);
            setAudioTitle(`Gravação Mic ${new Date().toLocaleTimeString("pt-BR")}`);
          }
        };
        reader.readAsDataURL(blob);
      };
      micRecorderRef.current = rec;
      rec.start();
      setRecordingMic(true);
    } catch {
      setAudioStatus("Permita o uso do microfone no navegador para gravar.");
    }
  };

  const handleProcessAudioWav = async (): Promise<Blob | null> => {
    if (!audioDataUrl) return null;
    setAudioProcessing(true);
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const tmp = new AudioCtx();
      const resp = await fetch(audioDataUrl);
      const buf = await tmp.decodeAudioData(await resp.arrayBuffer());
      await tmp.close();

      const sr = buf.sampleRate;
      const sOff = Math.max(0, Math.floor(trimStart * sr));
      const eOff = Math.min(buf.length, Math.max(sOff + sr * 0.3, Math.floor((trimEnd || buf.duration) * sr)));
      const sliceLen = eOff - sOff;

      const offline = new OfflineAudioContext(buf.numberOfChannels, sliceLen, sr);
      const clipped = offline.createBuffer(buf.numberOfChannels, sliceLen, sr);
      for (let ch = 0; ch < buf.numberOfChannels; ch++) {
        clipped.copyToChannel(buf.getChannelData(ch).slice(sOff, eOff), ch);
      }
      const src = offline.createBufferSource();
      src.buffer = clipped;

      let lastNode: AudioNode = src;
      if (noiseFilter) {
        const hp = offline.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 110;
        lastNode.connect(hp);
        lastNode = hp;
      }
      if (voiceBoost) {
        const comp = offline.createDynamicsCompressor();
        comp.threshold.value = -20;
        comp.ratio.value = 4;
        lastNode.connect(comp);
        lastNode = comp;
      }
      lastNode.connect(offline.destination);
      src.start();
      const rendered = await offline.startRendering();
      return audioBufferToWavBlob(rendered);
    } finally {
      setAudioProcessing(false);
    }
  };

  const handleGenerateAudioTts = async () => {
    if (!ttsScript.trim()) return;
    setAudioProcessing(true);
    setAudioStatus("Gerando narração neural com IA...");
    try {
      const res = await safeFetchJson<{ audioBase64: string; mimeType: string }>("/api/ai/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: ttsScript.trim(),
          voice: "Kore",
          style: ttsTone,
        }),
      });
      setAudioDataUrl(`data:${res.mimeType || "audio/wav"};base64,${res.audioBase64}`);
      setAudioTitle("Locução Neural IA");
      setAudioStatus("Locução gerada com sucesso!");
    } catch (err) {
      setAudioStatus(err instanceof Error ? err.message : "Erro ao gerar narração.");
    } finally {
      setAudioProcessing(false);
    }
  };

  // Background remover runner
  useEffect(() => {
    if (!bgOriginalUrl) return;
    let cancelled = false;
    setBgBusy(true);
    void removeImageBackground(bgOriginalUrl, { tolerance: bgTolerance, feather: bgFeather })
      .then((res) => {
        if (!cancelled) setBgResultUrl(res);
      })
      .finally(() => {
        if (!cancelled) setBgBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bgOriginalUrl, bgTolerance, bgFeather]);

  // Thumbnail Canvas Live Render (PRO)
  useEffect(() => {
    if (tab !== "thumbnail") return;
    const canvas = thumbCanvasRef.current;
    if (!canvas) return;
    const dims =
      thumbFormat === "9:16"
        ? { w: 1080, h: 1920 }
        : thumbFormat === "1:1"
        ? { w: 1080, h: 1080 }
        : thumbFormat === "4:5"
        ? { w: 1080, h: 1350 }
        : { w: 1280, h: 720 };
    canvas.width = dims.w;
    canvas.height = dims.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let cancelled = false;

    const loadImg = (src: string) =>
      new Promise<HTMLImageElement | null>((resolve) => {
        if (!src) {
          resolve(null);
          return;
        }
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });

    void Promise.all([
      loadImg(thumbBgImageUrl),
      loadImg(thumbSubjectUrl),
      loadImg(thumbChannelLogoUrl),
    ]).then(([bgImg, subjectImg, logoImg]) => {
      if (cancelled) return;

      // 1. Base Gradient
      const grad = ctx.createLinearGradient(0, 0, dims.w, dims.h);
      grad.addColorStop(0, thumbBgColor);
      grad.addColorStop(1, thumbGradColor);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, dims.w, dims.h);

      // 1B. Custom Background Image Layer (with Zoom, Position, Blur & Tinted Overlay)
      if (bgImg) {
        const baseBgScale = Math.max(dims.w / bgImg.naturalWidth, dims.h / bgImg.naturalHeight);
        const bgScale = baseBgScale * (thumbBgZoom / 100);
        const bw = bgImg.naturalWidth * bgScale;
        const bh = bgImg.naturalHeight * bgScale;
        const bx = (dims.w - bw) / 2 + thumbBgPosX * 6;
        const by = (dims.h - bh) / 2 + thumbBgPosY * 6;

        ctx.save();
        if (thumbBgBlur > 0) {
          ctx.filter = `blur(${thumbBgBlur}px)`;
        }
        ctx.drawImage(bgImg, bx, by, bw, bh);
        ctx.restore();

        if (thumbBgOverlay > 0) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.95, thumbBgOverlay / 100);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, dims.w, dims.h);
          ctx.restore();
        }
      }

      // 2. Decorative Scene / Background Effects
      if (thumbBgEffect === "rays") {
        ctx.save();
        ctx.translate(thumbLayout === "split_left" ? dims.w * 0.25 : dims.w * 0.72, dims.h * 0.5);
        for (let i = 0; i < 18; i++) {
          ctx.rotate((Math.PI * 2) / 18);
          ctx.fillStyle = "rgba(255,255,255,0.055)";
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(dims.w * 1.2, -55);
          ctx.lineTo(dims.w * 1.2, 55);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else if (thumbBgEffect === "grid") {
        ctx.save();
        ctx.strokeStyle = "rgba(255,255,255,0.09)";
        ctx.lineWidth = 2;
        const step = 72;
        for (let gx = 0; gx < dims.w; gx += step) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, dims.h);
          ctx.stroke();
        }
        for (let gy = 0; gy < dims.h; gy += step) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(dims.w, gy);
          ctx.stroke();
        }
        ctx.restore();
      } else if (thumbBgEffect === "diagonal") {
        ctx.save();
        ctx.translate(dims.w / 2, dims.h / 2);
        ctx.rotate(-0.32);
        for (let x = -dims.w; x < dims.w; x += 140) {
          ctx.fillStyle = "rgba(255,255,255,0.045)";
          ctx.fillRect(x, -dims.h, 64, dims.h * 2);
        }
        ctx.restore();
      } else if (thumbBgEffect === "bokeh") {
        const orbs = [
          [0.18, 0.22, 130, 0.12],
          [0.82, 0.18, 170, 0.14],
          [0.64, 0.78, 150, 0.11],
          [0.24, 0.76, 95, 0.1],
          [0.48, 0.44, 210, 0.08],
        ];
        for (const [rx, ry, rad, alpha] of orbs) {
          const cx = dims.w * rx;
          const cy = dims.h * ry;
          const og = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
          og.addColorStop(0, `${thumbAccent}55`);
          og.addColorStop(0.6, `rgba(255,255,255,${alpha})`);
          og.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = og;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (thumbBgEffect === "spotlight") {
        const sx = thumbLayout === "split_left" ? dims.w * 0.28 : dims.w * 0.72;
        const sg = ctx.createRadialGradient(sx, 0, 20, sx, dims.h * 0.55, dims.h * 0.95);
        sg.addColorStop(0, "rgba(255,255,255,0.28)");
        sg.addColorStop(0.45, `${thumbAccent}33`);
        sg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, dims.w, dims.h);
      } else if (thumbBgEffect === "fire_sparks") {
        ctx.save();
        for (let i = 0; i < 42; i++) {
          const px = ((i * 197 + 41) % 100) * (dims.w / 100);
          const py = ((i * 131 + 19) % 100) * (dims.h / 100);
          const pr = (i % 5) + 3;
          ctx.fillStyle = i % 2 === 0 ? `${thumbAccent}AA` : "rgba(255,255,255,0.55)";
          ctx.shadowColor = thumbAccent;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (thumbBgEffect === "glow" || thumbBgEffect === "rays" || thumbBgEffect === "fire_sparks") {
        const gx = thumbLayout === "split_left" ? dims.w * 0.28 : thumbLayout === "centered" ? dims.w * 0.5 : dims.w * 0.74;
        const gy = dims.h * 0.52;
        const rg = ctx.createRadialGradient(gx, gy, 20, gx, gy, dims.w * 0.55);
        rg.addColorStop(0, `${thumbAccent}66`);
        rg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, dims.w, dims.h);
      }

      // 3. Subject Foreground Photo
      if (subjectImg) {
        const baseScale =
          thumbLayout === "bottom_banner" || thumbLayout === "centered"
            ? Math.max(dims.w / subjectImg.naturalWidth, dims.h / subjectImg.naturalHeight)
            : Math.max((dims.h * 0.9) / subjectImg.naturalHeight, (dims.w * 0.46) / subjectImg.naturalWidth);
        const scale = baseScale * (thumbImgScale / 100);
        const dw = subjectImg.naturalWidth * scale;
        const dh = subjectImg.naturalHeight * scale;
        let dx = dims.w - dw - 24 + thumbImgOffsetX * 3;
        let dy = dims.h - dh + thumbImgOffsetY * 3;
        if (thumbLayout === "split_left") {
          dx = 24 + thumbImgOffsetX * 3;
        } else if (thumbLayout === "centered" || thumbLayout === "bottom_banner") {
          dx = (dims.w - dw) / 2 + thumbImgOffsetX * 3;
          dy = (dims.h - dh) / 2 + thumbImgOffsetY * 3;
        }

        ctx.save();
        if (thumbImgFlipX) {
          ctx.translate(dx + dw / 2, dy + dh / 2);
          ctx.scale(-1, 1);
          ctx.translate(-(dx + dw / 2), -(dy + dh / 2));
        }
        if (thumbImgOutline) {
          const offsets = [
            [-6, 0],
            [6, 0],
            [0, -6],
            [0, 6],
          ];
          for (const [ox, oy] of offsets) {
            ctx.save();
            ctx.shadowColor = "#FFFFFF";
            ctx.shadowBlur = 2;
            ctx.drawImage(subjectImg, dx + ox, dy + oy, dw, dh);
            ctx.restore();
          }
        }
        if (thumbImgGlow) {
          ctx.shadowColor = thumbAccent;
          ctx.shadowBlur = 40;
        }
        ctx.drawImage(subjectImg, dx, dy, dw, dh);
        ctx.restore();
      }

      // 4. Vignette & Bottom Banner Gradient
      if (thumbVignette > 0) {
        const vg = ctx.createRadialGradient(
          dims.w / 2,
          dims.h / 2,
          dims.w * 0.25,
          dims.w / 2,
          dims.h / 2,
          Math.max(dims.w, dims.h) * 0.78,
        );
        vg.addColorStop(0, "rgba(0,0,0,0)");
        vg.addColorStop(1, `rgba(4,8,18,${(thumbVignette / 100) * 0.88})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, dims.w, dims.h);
      }

      if (thumbLayout === "bottom_banner") {
        const bgGrad = ctx.createLinearGradient(0, dims.h * 0.36, 0, dims.h);
        bgGrad.addColorStop(0, "rgba(8,17,32,0)");
        bgGrad.addColorStop(1, "rgba(8,17,32,0.94)");
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, dims.h * 0.36, dims.w, dims.h * 0.64);
      }

      // 5. Typography & Layout Alignment
      const padX = 64;
      const defaultAlign =
        thumbLayout === "centered"
          ? "center"
          : thumbLayout === "split_left" && subjectImg
          ? "right"
          : "left";
      const resolvedAlign = thumbTextAlign === "auto" ? defaultAlign : thumbTextAlign;
      const textMaxW =
        thumbLayout === "centered" || thumbLayout === "bottom_banner" || !subjectImg
          ? dims.w - padX * 2
          : dims.w * 0.56;
      const anchorX =
        resolvedAlign === "center"
          ? dims.w / 2
          : resolvedAlign === "right"
          ? dims.w - padX
          : padX;
      ctx.textAlign = resolvedAlign;

      // 6. Badge / Tag Pill
      const badgeStartY = (thumbLayout === "bottom_banner" ? dims.h * 0.45 : 64) + thumbTextOffsetY;
      if (thumbBadge.trim()) {
        ctx.font = "900 25px Manrope, sans-serif";
        const bText = thumbUppercase ? thumbBadge.toUpperCase() : thumbBadge;
        const bw = Math.min(dims.w - 128, ctx.measureText(bText).width + 52);
        const bx =
          resolvedAlign === "center"
            ? dims.w / 2 - bw / 2
            : resolvedAlign === "right"
            ? dims.w - padX - bw
            : padX;
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.35)";
        ctx.shadowBlur = 16;
        if (thumbBadgeStyle === "slant") {
          ctx.translate(bx + bw / 2, badgeStartY + 25);
          ctx.transform(1, 0, -0.18, 1, 0, 0);
          ctx.fillStyle = thumbAccent;
          ctx.fillRect(-bw / 2, -25, bw, 50);
        } else if (thumbBadgeStyle === "outline") {
          ctx.strokeStyle = thumbAccent;
          ctx.lineWidth = 4;
          ctx.fillStyle = "rgba(8,17,32,0.72)";
          ctx.beginPath();
          ctx.roundRect(bx, badgeStartY, bw, 50, 12);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = thumbAccent;
          ctx.beginPath();
          ctx.roundRect(bx, badgeStartY, bw, 50, thumbBadgeStyle === "square" ? 6 : 25);
          ctx.fill();
        }
        ctx.restore();

        ctx.save();
        ctx.fillStyle = thumbBadgeStyle === "outline" ? thumbAccent : "#081120";
        ctx.textBaseline = "middle";
        ctx.textAlign = "center";
        ctx.fillText(bText, bx + bw / 2, badgeStartY + 26, bw - 20);
        ctx.restore();
      }

      // 7. Main Headline
      ctx.textAlign = resolvedAlign;
      const baseSize = thumbFormat === "9:16" ? 84 : thumbFormat === "4:5" ? 76 : 72;
      const fSize = Math.round((baseSize * thumbFontScale) / 100);
      const fontStack =
        thumbFont === "Impact"
          ? `900 ${fSize}px Impact, "Arial Black", sans-serif`
          : thumbFont === "Arial Black"
          ? `900 ${fSize}px "Arial Black", Impact, sans-serif`
          : thumbFont === "Georgia"
          ? `900 ${fSize}px Georgia, serif`
          : `900 ${fSize}px "${thumbFont}", Manrope, sans-serif`;
      ctx.font = fontStack;
      ctx.textBaseline = "alphabetic";

      const displayHeadline = thumbUppercase ? thumbTitle.toUpperCase() : thumbTitle;
      const words = displayHeadline.split(/\s+/).filter(Boolean);
      const lines: string[] = [];
      let line = "";
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > textMaxW && line) {
          lines.push(line);
          line = word;
        } else {
          line = test;
        }
      }
      if (line) lines.push(line);

      let y =
        (thumbLayout === "bottom_banner"
          ? dims.h * 0.59
          : thumbFormat === "9:16"
          ? dims.h * 0.24
          : 210) + thumbTextOffsetY;

      const lineAdvance = fSize * (thumbLineHeight / 100);
      for (let i = 0; i < lines.length; i++) {
        const isLastHighlight = thumbHighlightLastLine && i === lines.length - 1 && lines.length > 1;
        const lineText = lines[i];

        if (thumbTextStyleMode === "highlight_box") {
          const tw = Math.min(textMaxW + 24, ctx.measureText(lineText).width + 32);
          const boxX =
            resolvedAlign === "center"
              ? anchorX - tw / 2
              : resolvedAlign === "right"
              ? anchorX - tw + 14
              : anchorX - 14;
          ctx.save();
          ctx.fillStyle = isLastHighlight ? thumbAccent : thumbStrokeColor;
          ctx.shadowColor = "rgba(0,0,0,0.45)";
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.roundRect(boxX, y - fSize * 0.86, tw, fSize * 1.04, 12);
          ctx.fill();
          ctx.restore();

          ctx.save();
          ctx.fillStyle = isLastHighlight ? "#081120" : thumbTitleColor;
          ctx.fillText(lineText, anchorX, y, textMaxW);
          ctx.restore();
        } else {
          ctx.save();
          if (thumbTextStyleMode === "neon_glow") {
            ctx.shadowColor = isLastHighlight ? thumbAccent : thumbTitleColor;
            ctx.shadowBlur = 28;
            ctx.shadowOffsetY = 0;
          } else {
            ctx.shadowColor = "rgba(0,0,0,0.72)";
            ctx.shadowBlur = 18;
            ctx.shadowOffsetY = 6;
          }
          if (thumbTextStyleMode === "stroke" && thumbStrokeWidth > 0) {
            ctx.lineWidth = thumbStrokeWidth;
            ctx.lineJoin = "round";
            ctx.strokeStyle = thumbStrokeColor;
            ctx.strokeText(lineText, anchorX, y, textMaxW);
          }
          ctx.fillStyle = isLastHighlight ? thumbAccent : thumbTitleColor;
          ctx.fillText(lineText, anchorX, y, textMaxW);
          ctx.restore();
        }
        y += lineAdvance;
      }

      // 8. Subtitle
      if (thumbSubtitle.trim()) {
        ctx.save();
        ctx.font = "700 27px Manrope, sans-serif";
        if (thumbSubtitleBg) {
          const subW = Math.min(textMaxW, ctx.measureText(thumbSubtitle).width + 34);
          const subX =
            resolvedAlign === "center"
              ? anchorX - subW / 2
              : resolvedAlign === "right"
              ? anchorX - subW
              : anchorX;
          ctx.fillStyle = "rgba(8,17,32,0.78)";
          ctx.beginPath();
          ctx.roundRect(subX, y - 6, subW, 46, 12);
          ctx.fill();
          ctx.fillStyle = "#FFFFFF";
          ctx.textBaseline = "middle";
          ctx.fillText(thumbSubtitle, resolvedAlign === "center" ? anchorX : resolvedAlign === "right" ? anchorX - 16 : anchorX + 16, y + 17, textMaxW - 24);
        } else {
          ctx.fillStyle = "rgba(255,255,255,0.94)";
          ctx.shadowColor = "rgba(0,0,0,0.8)";
          ctx.shadowBlur = 12;
          ctx.fillText(thumbSubtitle, anchorX, y + 18, textMaxW);
        }
        ctx.restore();
      }

      // 9. Graphic Sticker Badge
      if (thumbSticker !== "none") {
        const sx = resolvedAlign === "right" ? padX + 54 : dims.w - padX - 54;
        const sy = 96;
        ctx.save();
        ctx.fillStyle = thumbAccent;
        ctx.shadowColor = "rgba(0,0,0,0.45)";
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(sx, sy, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#081120";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        if (thumbSticker === "play") {
          ctx.beginPath();
          ctx.moveTo(sx - 12, sy - 18);
          ctx.lineTo(sx + 20, sy);
          ctx.lineTo(sx - 12, sy + 18);
          ctx.closePath();
          ctx.fill();
        } else {
          const glyphMap: Record<string, { label: string; size: number }> = {
            fire: { label: "HOT", size: 28 },
            star: { label: "TOP", size: 28 },
            live: { label: "AO VIVO", size: 17 },
            new: { label: "NOVO", size: 22 },
            percent: { label: "100%", size: 24 },
            arrow: { label: ">>>", size: 28 },
          };
          const g = glyphMap[thumbSticker] || { label: "TOP", size: 26 };
          ctx.font = `900 ${g.size}px Manrope, sans-serif`;
          ctx.fillText(g.label, sx, sy + 2);
        }
        ctx.restore();
      }

      // 10. Channel Logo & Footer Tag + Accent Bar
      const bottomY = dims.h - 56;
      const barX =
        resolvedAlign === "center"
          ? dims.w / 2 - 90
          : resolvedAlign === "right"
          ? dims.w - padX - 180
          : padX;
      ctx.fillStyle = thumbAccent;
      ctx.beginPath();
      ctx.roundRect(barX, bottomY, 180, 10, 5);
      ctx.fill();

      if (thumbFooterTag.trim()) {
        ctx.save();
        ctx.font = "800 22px Manrope, sans-serif";
        ctx.fillStyle = "rgba(255,255,255,0.88)";
        ctx.shadowColor = "rgba(0,0,0,0.8)";
        ctx.shadowBlur = 10;
        const tagY = bottomY - 18;
        ctx.fillText(thumbFooterTag, anchorX, tagY, textMaxW);
        ctx.restore();
      }

      if (logoImg) {
        const lx = resolvedAlign === "right" ? padX + 40 : dims.w - padX - 40;
        const ly = dims.h - 72;
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.55)";
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(lx, ly, 38, 0, Math.PI * 2);
        ctx.fillStyle = thumbAccent;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(lx, ly, 34, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(logoImg, lx - 34, ly - 34, 68, 68);
        ctx.restore();
      }

      // 11. Outer Frame Border
      if (thumbBorderStyle !== "none") {
        ctx.save();
        ctx.strokeStyle = thumbAccent;
        if (thumbBorderStyle === "glow") {
          ctx.shadowColor = thumbAccent;
          ctx.shadowBlur = 32;
          ctx.lineWidth = 14;
          ctx.strokeRect(7, 7, dims.w - 14, dims.h - 14);
        } else if (thumbBorderStyle === "double") {
          ctx.lineWidth = 10;
          ctx.strokeRect(12, 12, dims.w - 24, dims.h - 24);
          ctx.lineWidth = 4;
          ctx.strokeStyle = "rgba(255,255,255,0.82)";
          ctx.strokeRect(28, 28, dims.w - 56, dims.h - 56);
        } else {
          ctx.lineWidth = 14;
          ctx.strokeRect(7, 7, dims.w - 14, dims.h - 14);
        }
        ctx.restore();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    tab,
    thumbFormat,
    thumbLayout,
    thumbTitle,
    thumbSubtitle,
    thumbBadge,
    thumbFooterTag,
    thumbBadgeStyle,
    thumbBgColor,
    thumbGradColor,
    thumbAccent,
    thumbTitleColor,
    thumbStrokeColor,
    thumbFont,
    thumbFontScale,
    thumbUppercase,
    thumbTextStyleMode,
    thumbStrokeWidth,
    thumbTextAlign,
    thumbTextOffsetY,
    thumbLineHeight,
    thumbHighlightLastLine,
    thumbSubtitleBg,
    thumbBgImageUrl,
    thumbBgBlur,
    thumbBgOverlay,
    thumbBgZoom,
    thumbBgPosX,
    thumbBgPosY,
    thumbBgEffect,
    thumbVignette,
    thumbSticker,
    thumbBorderStyle,
    thumbChannelLogoUrl,
    thumbSubjectUrl,
    thumbImgScale,
    thumbImgOffsetX,
    thumbImgOffsetY,
    thumbImgFlipX,
    thumbImgGlow,
    thumbImgOutline,
  ]);

  // Digital Converter Handler
  const handleRunConverterFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setConvBusy(true);
    setConvStatus("Convertendo arquivo...");
    try {
      if (convKind === "image") {
        const url = await new Promise<string>((res) => {
          const r = new FileReader();
          r.onload = () => res(typeof r.result === "string" ? r.result : "");
          r.readAsDataURL(file);
        });
        const img = new Image();
        await new Promise<void>((res) => {
          img.onload = () => res();
          img.src = url;
        });
        const targetW = convResizeWidth > 0 ? convResizeWidth : img.naturalWidth;
        const targetH = Math.max(1, Math.round((img.naturalHeight * targetW) / Math.max(1, img.naturalWidth)));
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        canvas.getContext("2d")?.drawImage(img, 0, 0, targetW, targetH);

        const q = Math.min(1, Math.max(0.4, convQuality / 100));
        if (convTargetFmt === "pdf") {
          const pdf = new jsPDF({
            orientation: targetW > targetH ? "landscape" : "portrait",
            unit: "px",
            format: [targetW, targetH],
          });
          pdf.addImage(canvas.toDataURL("image/jpeg", q), "JPEG", 0, 0, targetW, targetH);
          downloadBlob(pdf.output("blob"), getSafeFilename(file.name.replace(/\.[^.]+$/, ""), "pdf"));
        } else {
          const mime = convTargetFmt === "jpeg" ? "image/jpeg" : convTargetFmt === "webp" ? "image/webp" : "image/png";
          const outUrl = canvas.toDataURL(mime, q);
          const b = await (await fetch(outUrl)).blob();
          downloadBlob(b, getSafeFilename(file.name.replace(/\.[^.]+$/, ""), convTargetFmt === "jpeg" ? "jpg" : convTargetFmt));
        }
        setConvStatus(`Imagem convertida (${targetW}×${targetH}px) para .${convTargetFmt.toUpperCase()}!`);
      } else if (convKind === "audio") {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const buf = await ctx.decodeAudioData(await file.arrayBuffer());
        await ctx.close();
        const wav = audioBufferToWavBlob(buf);
        downloadBlob(wav, getSafeFilename(file.name.replace(/\.[^.]+$/, ""), "wav"));
        setConvStatus("Áudio convertido para .WAV PCM!");
      }
    } catch (err) {
      setConvStatus(err instanceof Error ? err.message : "Erro ao converter arquivo.");
    } finally {
      setConvBusy(false);
    }
    e.target.value = "";
  };

  const handleConvertDocText = () => {
    const content = convDocText.trim();
    if (!content) return;
    if (convTargetFmt === "pdf") {
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(18);
      pdf.text(convDocTitle || "Documento", 20, 24);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);
      pdf.text(pdf.splitTextToSize(content, 170), 20, 38);
      downloadBlob(pdf.output("blob"), getSafeFilename(convDocTitle, "pdf"));
    } else if (convTargetFmt === "html") {
      const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${convDocTitle}</title></head><body style="font-family:sans-serif;max-width:760px;margin:40px auto;line-height:1.6"><h1>${convDocTitle}</h1><pre style="white-space:pre-wrap;font-family:inherit">${content}</pre></body></html>`;
      downloadBlob(new Blob([html], { type: "text/html;charset=utf-8" }), getSafeFilename(convDocTitle, "html"));
    } else {
      downloadBlob(new Blob([`# ${convDocTitle}\n\n${content}`], { type: "text/markdown;charset=utf-8" }), getSafeFilename(convDocTitle, "md"));
    }
    setConvStatus(`Documento convertido para .${convTargetFmt.toUpperCase()}!`);
  };

  return (
    <div className="space-y-6 text-[#081120]">
      <div className="space-y-4 rounded-3xl border border-[#e4ebf5] bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-2 lg:flex-row lg:items-center">
          <div>
            <p className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#0b3ba8]">
              CENTRAL DE FERRAMENTAS · 12 UTILITÁRIOS DIGITAIS
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold text-[#081120] sm:text-3xl">
              Central de Ferramentas
            </h1>
            <p className="mt-1 text-sm text-[#5b6d87]">
              Miniaturas profissionais, legendas automáticas, estúdio de áudio, recorte de fundo, conversor com compressão, QR Code, OCR, paletas e organizador.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "thumbnail" as ExtraTab, label: "Estúdio de Miniaturas", icon: ImageIcon },
            { id: "bg_remover" as ExtraTab, label: "Removedor de Fundo", icon: Scissors },
            { id: "converter" as ExtraTab, label: "Conversor & Redimensionar", icon: RefreshCw },
            { id: "subtitles" as ExtraTab, label: "Central de Legendas", icon: Captions },
            { id: "audio" as ExtraTab, label: "Estúdio de Áudio", icon: FileAudio },
            { id: "brand_kit" as ExtraTab, label: "Kit de Marca", icon: Palette },
            { id: "qr_barcode" as ExtraTab, label: "QR Code & Barras", icon: QrCode },
            { id: "ocr" as ExtraTab, label: "Extrator de Texto (OCR)", icon: ScanText },
            { id: "palettes" as ExtraTab, label: "Paletas & Fontes", icon: Sparkles },
            { id: "dimensions" as ExtraTab, label: "Calculadora de Formatos", icon: Ruler },
            { id: "watermark" as ExtraTab, label: "Marca d'Água & Mockups", icon: Shield },
            { id: "organizer" as ExtraTab, label: "Organizador de Pastas", icon: FolderInput },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold transition-colors ${
                  tab === item.id ? "bg-[#0b3ba8] text-white" : "border border-[#dbe6f5] bg-white text-[#081120] hover:bg-[#f4f8fd]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. CENTRAL DE LEGENDAS */}
      {tab === "subtitles" && (
        <div className="space-y-5 rounded-3xl border border-[#e4ebf5] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#081120]">Central de Legendas com IA</h2>
              <p className="text-xs text-[#5b6d87]">Envie um áudio ou vídeo para gerar legendas sincronizadas, edite os blocos e exporte em .SRT, .VTT ou direto para o Estúdio de Vídeo.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input ref={subUploadRef} type="file" accept="audio/*,video/*" onChange={(e) => void handleTranscribeFile(e)} className="hidden" />
              <button
                type="button"
                disabled={subTranscribing}
                onClick={() => subUploadRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
              >
                {subTranscribing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                {subTranscribing ? "Transcrevendo..." : "Enviar Áudio / Vídeo"}
              </button>
              <button
                type="button"
                onClick={() =>
                  setSegments((prev) => [
                    ...prev,
                    {
                      id: `seg-${Date.now()}`,
                      startSec: prev.length ? prev[prev.length - 1].endSec : 0,
                      endSec: (prev.length ? prev[prev.length - 1].endSec : 0) + 3,
                      text: "Nova linha de legenda",
                    },
                  ])
                }
                className="cursor-pointer rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-bold text-[#081120]"
              >
                + Adicionar Linha
              </button>
            </div>
          </div>

          {subStatus && <p className="text-xs font-semibold text-[#0b3ba8]">{subStatus}</p>}

          <div className="space-y-2">
            {segments.map((seg, idx) => (
              <div key={seg.id} className="grid items-center gap-2 rounded-xl border border-[#e4ebf5] bg-[#f8fbff] p-2.5 sm:grid-cols-12">
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  value={seg.startSec}
                  onChange={(e) =>
                    setSegments((prev) => prev.map((x, i) => (i === idx ? { ...x, startSec: Number(e.target.value) || 0 } : x)))
                  }
                  className="rounded-lg border border-[#dbe6f5] bg-white px-2 py-1 font-mono-tech text-xs sm:col-span-2"
                />
                <input
                  type="number"
                  step={0.1}
                  min={0.5}
                  value={seg.endSec}
                  onChange={(e) =>
                    setSegments((prev) => prev.map((x, i) => (i === idx ? { ...x, endSec: Number(e.target.value) || 1 } : x)))
                  }
                  className="rounded-lg border border-[#dbe6f5] bg-white px-2 py-1 font-mono-tech text-xs sm:col-span-2"
                />
                <input
                  type="text"
                  value={seg.text}
                  onChange={(e) =>
                    setSegments((prev) => prev.map((x, i) => (i === idx ? { ...x, text: e.target.value } : x)))
                  }
                  className="rounded-lg border border-[#dbe6f5] bg-white px-3 py-1 text-xs sm:col-span-7"
                />
                <button
                  type="button"
                  onClick={() => setSegments((prev) => prev.filter((_, i) => i !== idx))}
                  className="justify-self-end p-1 text-red-500 sm:col-span-1"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-[#e4ebf5] pt-4">
            <button type="button" onClick={() => handleDownloadSubtitles("srt")} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#dbe6f5] px-3.5 py-2 text-xs font-bold text-[#081120]">
              <Download className="h-3.5 w-3.5 text-[#0b3ba8]" /> Baixar .SRT
            </button>
            <button type="button" onClick={() => handleDownloadSubtitles("vtt")} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#dbe6f5] px-3.5 py-2 text-xs font-bold text-[#081120]">
              <Download className="h-3.5 w-3.5 text-[#0b3ba8]" /> Baixar .VTT
            </button>
            <button type="button" onClick={() => handleDownloadSubtitles("txt")} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#dbe6f5] px-3.5 py-2 text-xs font-bold text-[#081120]">
              <Download className="h-3.5 w-3.5 text-[#0b3ba8]" /> Baixar .TXT
            </button>
            <button
              type="button"
              onClick={() =>
                onHandoffMedia({
                  id: `subs-${Date.now()}`,
                  title: "Legendas Sincronizadas",
                  mediaType: "subtitles",
                  subtitles: segments,
                  target: "video_editor",
                })
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#dfeefd] px-4 py-2 text-xs font-bold text-[#0b3ba8]"
            >
              <Film className="h-3.5 w-3.5" /> Enviar para Estúdio de Vídeo
            </button>
          </div>
        </div>
      )}

      {/* 2. ESTÚDIO DE ÁUDIO */}
      {tab === "audio" && (
        <div className="grid gap-6 rounded-3xl border border-[#e4ebf5] bg-white p-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <h2 className="font-display text-lg font-extrabold text-[#081120]">Gravação, Corte & Tratamento de Áudio</h2>
            <div className="flex flex-wrap gap-2">
              <input
                ref={audioUploadRef}
                type="file"
                accept="audio/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  const r = new FileReader();
                  r.onload = () => {
                    if (typeof r.result === "string") {
                      setAudioDataUrl(r.result);
                      setAudioTitle(f.name.replace(/\.[^.]+$/, ""));
                    }
                  };
                  r.readAsDataURL(f);
                }}
                className="hidden"
              />
              <button type="button" onClick={() => audioUploadRef.current?.click()} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#dfeefd] px-3.5 py-2 text-xs font-bold text-[#0b3ba8]">
                <Upload className="h-3.5 w-3.5" /> Enviar Áudio
              </button>
              <button
                type="button"
                onClick={() => void handleToggleMic()}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${
                  recordingMic ? "bg-red-600 text-white" : "bg-[#0b3ba8] text-white"
                }`}
              >
                {recordingMic ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                {recordingMic ? "Parar Gravação" : "Gravar Microfone"}
              </button>
            </div>

            {audioDataUrl && (
              <div className="space-y-3 rounded-2xl border border-[#e4ebf5] bg-[#f8fbff] p-4">
                <input
                  type="text"
                  value={audioTitle}
                  onChange={(e) => setAudioTitle(e.target.value)}
                  className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-1.5 text-xs font-bold"
                />
                <audio controls src={audioDataUrl} className="w-full" />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-[#475569]">Corte Início (s)</label>
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      max={Math.max(0, trimEnd - 0.3)}
                      value={trimStart}
                      onChange={(e) => setTrimStart(Number(e.target.value) || 0)}
                      className="mt-1 w-full rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#475569]">Corte Fim (s · máx {audioDuration}s)</label>
                    <input
                      type="number"
                      step={0.1}
                      min={trimStart + 0.3}
                      max={audioDuration || 999}
                      value={trimEnd}
                      onChange={(e) => setTrimEnd(Number(e.target.value) || audioDuration)}
                      className="mt-1 w-full rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1 text-xs"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-4">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                    <input type="checkbox" checked={noiseFilter} onChange={(e) => setNoiseFilter(e.target.checked)} className="accent-[#0b3ba8]" />
                    Filtro Redução de Ruído (Highpass)
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                    <input type="checkbox" checked={voiceBoost} onChange={(e) => setVoiceBoost(e.target.checked)} className="accent-[#0b3ba8]" />
                    Compressor & Limpeza Vocal
                  </label>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={audioProcessing}
                    onClick={async () => {
                      const wav = await handleProcessAudioWav();
                      if (wav) downloadBlob(wav, getSafeFilename(audioTitle, "wav"));
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white"
                  >
                    <Download className="h-3.5 w-3.5" /> Exportar .WAV Tratado
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const wav = await handleProcessAudioWav();
                      if (!wav) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === "string") {
                          onHandoffMedia({
                            id: `aud-${Date.now()}`,
                            title: audioTitle,
                            mediaType: "audio",
                            dataUrl: reader.result,
                            target: "video_editor",
                          });
                        }
                      };
                      reader.readAsDataURL(wav);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#dfeefd] px-3.5 py-2 text-xs font-bold text-[#0b3ba8]"
                  >
                    <Film className="h-3.5 w-3.5" /> Enviar para Estúdio de Vídeo
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-[#e4ebf5] bg-[#f8fbff] p-4 lg:col-span-6">
            <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-[#081120]">
              <Sparkles className="h-4 w-4 text-[#0b3ba8]" />
              Gerar Narração / Voz com IA
            </h3>
            <textarea
              rows={4}
              value={ttsScript}
              onChange={(e) => setTtsScript(e.target.value)}
              placeholder="Digite o texto que deseja transformar em narração profissional..."
              className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={ttsTone}
              onChange={(e) => setTtsTone(e.target.value)}
              placeholder="Estilo da fala (ex.: publicitário energético)"
              className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              disabled={audioProcessing || !ttsScript.trim()}
              onClick={() => void handleGenerateAudioTts()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {audioProcessing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Gerar Narração no Estúdio de Áudio
            </button>
            {audioStatus && <p className="text-xs font-medium text-[#0b3ba8]">{audioStatus}</p>}
          </div>
        </div>
      )}

      {/* 3. REMOVEDOR DE FUNDO */}
      {tab === "bg_remover" && (
        <div className="grid gap-6 rounded-3xl border border-[#e4ebf5] bg-white p-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <h2 className="font-display text-lg font-extrabold text-[#081120]">Removedor de Fundo Inteligente</h2>
            <p className="text-xs text-[#5b6d87]">Recorte o fundo com controle de tolerância e suavização de bordas, troque por fundo transparente ou cor sólida e exporte em PNG.</p>
            <input
              ref={bgUploadRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                const r = new FileReader();
                r.onload = () => {
                  if (typeof r.result === "string") setBgOriginalUrl(r.result);
                };
                r.readAsDataURL(f);
              }}
              className="hidden"
            />
            <button type="button" onClick={() => bgUploadRef.current?.click()} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white">
              <Upload className="h-3.5 w-3.5" /> Enviar Imagem
            </button>

            <div className="space-y-3 rounded-2xl border border-[#e4ebf5] bg-[#f8fbff] p-4">
              <div>
                <label className="flex justify-between text-xs font-semibold">
                  <span>Tolerância de cor</span>
                  <span className="font-mono-tech text-[#0b3ba8]">{bgTolerance}</span>
                </label>
                <input type="range" min={10} max={110} value={bgTolerance} onChange={(e) => setBgTolerance(Number(e.target.value))} className="w-full accent-[#0b3ba8]" />
              </div>
              <div>
                <label className="flex justify-between text-xs font-semibold">
                  <span>Suavização de borda</span>
                  <span className="font-mono-tech text-[#0b3ba8]">{bgFeather}px</span>
                </label>
                <input type="range" min={0} max={30} value={bgFeather} onChange={(e) => setBgFeather(Number(e.target.value))} className="w-full accent-[#0b3ba8]" />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold">Fundo da prévia:</span>
                {["transparent", "#ffffff", "#081120", "#0b3ba8", "#dfeefd"].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setBgBackdrop(c)}
                    className={`h-6 w-6 cursor-pointer rounded-full border ${bgBackdrop === c ? "ring-2 ring-[#0b3ba8]" : ""}`}
                    style={{ background: c === "transparent" ? "repeating-conic-gradient(#cbd5e1 0% 25%, #fff 0% 50%) 50% / 10px 10px" : c }}
                  />
                ))}
              </div>
            </div>

            {bgResultUrl && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const b = await (await fetch(bgResultUrl)).blob();
                    downloadBlob(b, getSafeFilename("recorte-sem-fundo", "png"));
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white"
                >
                  <Download className="h-3.5 w-3.5" /> Baixar PNG Transparente
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onHandoffMedia({
                      id: `bg-${Date.now()}`,
                      title: "Recorte Sem Fundo",
                      mediaType: "image",
                      dataUrl: bgResultUrl,
                      target: "photo_studio",
                    })
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#dfeefd] px-3.5 py-2 text-xs font-bold text-[#0b3ba8]"
                >
                  <Wand2 className="h-3.5 w-3.5" /> Abrir no Estúdio de Fotografia
                </button>
              </div>
            )}
          </div>

          <div className="flex min-h-[340px] items-center justify-center rounded-2xl border border-[#dbe6f5] p-6 lg:col-span-7" style={{ background: bgBackdrop === "transparent" ? "repeating-conic-gradient(#e2e8f0 0% 25%, #f8fafc 0% 50%) 50% / 18px 18px" : bgBackdrop }}>
            {bgBusy ? (
              <Loader2 className="h-8 w-8 animate-spin text-[#0b3ba8]" />
            ) : bgResultUrl ? (
              <img src={bgResultUrl} alt="Resultado sem fundo" className="max-h-[320px] rounded-lg object-contain" />
            ) : (
              <p className="text-xs font-medium text-[#5b6d87]">Envie uma imagem para remover o fundo instantaneamente.</p>
            )}
          </div>
        </div>
      )}

      {/* 4. KIT DE MARCA */}
      {tab === "brand_kit" && (
        <div className="grid gap-6 rounded-3xl border border-[#e4ebf5] bg-white p-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <h2 className="font-display text-lg font-extrabold text-[#081120]">Criar / Salvar Kit de Marca</h2>
            <input type="text" value={kitName} onChange={(e) => setKitName(e.target.value)} placeholder="Nome da marca" className="w-full rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs font-bold" />
            <input type="text" value={kitTagline} onChange={(e) => setKitTagline(e.target.value)} placeholder="Slogan / assinatura" className="w-full rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs" />
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: "Primária", val: kitPrimary, set: setKitPrimary },
                { label: "Secundária", val: kitSecondary, set: setKitSecondary },
                { label: "Destaque", val: kitAccent, set: setKitAccent },
                { label: "Fundo", val: kitBg, set: setKitBg },
              ].map((c) => (
                <div key={c.label} className="rounded-xl border border-[#e4ebf5] p-2 text-center">
                  <input type="color" value={c.val} onChange={(e) => c.set(e.target.value.toUpperCase())} className="mx-auto h-7 w-full cursor-pointer border-0 bg-transparent" />
                  <span className="mt-1 block text-[10px] font-semibold text-[#475569]">{c.label}</span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="text" value={kitDisplayFont} onChange={(e) => setKitDisplayFont(e.target.value)} placeholder="Fonte títulos" className="rounded-xl border border-[#dbe6f5] px-3 py-1.5 text-xs" />
              <input type="text" value={kitBodyFont} onChange={(e) => setKitBodyFont(e.target.value)} placeholder="Fonte textos" className="rounded-xl border border-[#dbe6f5] px-3 py-1.5 text-xs" />
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={kitLogoInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  const r = new FileReader();
                  r.onload = () => typeof r.result === "string" && setKitLogoUrl(r.result);
                  r.readAsDataURL(f);
                }}
                className="hidden"
              />
              <button type="button" onClick={() => kitLogoInputRef.current?.click()} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#dbe6f5] px-3 py-1.5 text-xs font-semibold">
                <Upload className="h-3.5 w-3.5 text-[#0b3ba8]" /> Subir Logo
              </button>
              <button
                type="button"
                disabled={kitSaving || !kitName.trim()}
                onClick={async () => {
                  setKitSaving(true);
                  await saveBrandKit({
                    id: `kit-${Date.now()}`,
                    ownerId,
                    name: kitName.trim(),
                    tagline: kitTagline.trim(),
                    primaryHex: kitPrimary,
                    secondaryHex: kitSecondary,
                    accentHex: kitAccent,
                    backgroundHex: kitBg,
                    displayFont: kitDisplayFont,
                    bodyFont: kitBodyFont,
                    logoDataUrl: kitLogoUrl || undefined,
                    updatedAt: new Date().toISOString(),
                  });
                  await onRefreshBrandKits();
                  setKitSaving(false);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-1.5 text-xs font-bold text-white"
              >
                <Save className="h-3.5 w-3.5" /> Salvar Kit
              </button>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-7">
            <h3 className="font-display text-sm font-bold text-[#081120]">Kits Salvos ({brandKits.length}) — prontos nos Estúdios</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {brandKits.map((k) => (
                <div key={k.id} className="rounded-2xl border border-[#e4ebf5] bg-[#f8fbff] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-sm font-bold text-[#081120]">{k.name}</p>
                      <p className="text-[11px] text-[#5b6d87]">{k.tagline}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteBrandKit(k.id);
                        await onRefreshBrandKits();
                      }}
                      className="text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-3 flex items-center gap-1.5">
                    {[k.primaryHex, k.secondaryHex, k.accentHex, k.backgroundHex].map((hex, i) => (
                      <span key={i} className="h-6 w-6 rounded-full border border-black/10" style={{ backgroundColor: hex }} title={hex} />
                    ))}
                    {k.logoDataUrl && <img src={k.logoDataUrl} alt={k.name} className="ml-auto h-7 w-7 rounded object-contain bg-white p-0.5" />}
                  </div>
                </div>
              ))}
              {brandKits.length === 0 && (
                <p className="rounded-2xl border border-dashed border-[#dbe6f5] p-6 text-xs text-[#5b6d87] sm:col-span-2">
                  Nenhum Kit de Marca salvo ainda. Crie um ao lado para aplicar cores e logos nos editores.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. CONVERSOR DIGITAL */}
      {tab === "converter" && (
        <div className="space-y-4 rounded-3xl border border-[#e4ebf5] bg-white p-6">
          <h2 className="font-display text-lg font-extrabold text-[#081120]">Conversor Digital de Arquivos</h2>
          <div className="flex flex-wrap gap-2">
            {[
              { id: "image" as const, label: "Imagem (PNG / JPG / WebP / PDF)", defaultOut: "webp" as const },
              { id: "audio" as const, label: "Áudio (Para .WAV PCM)", defaultOut: "wav" as const },
              { id: "doc" as const, label: "Documento / Texto (PDF / HTML / MD)", defaultOut: "pdf" as const },
            ].map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => {
                  setConvKind(k.id);
                  setConvTargetFmt(k.defaultOut);
                }}
                className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold ${
                  convKind === k.id ? "bg-[#0b3ba8] text-white" : "border border-[#dbe6f5] bg-white text-[#081120]"
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>

          {convKind !== "doc" ? (
            <div className="space-y-4 rounded-2xl border border-[#e4ebf5] bg-[#f8fbff] p-5">
              {convKind === "image" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] font-bold text-[#081120]">
                      Redimensionar largura (0 = manter original)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={6000}
                      value={convResizeWidth}
                      onChange={(e) => setConvResizeWidth(Math.max(0, Number(e.target.value) || 0))}
                      placeholder="Ex: 1080 (0 = original)"
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 font-mono-tech text-xs"
                    />
                  </div>
                  <div>
                    <label className="flex justify-between text-[11px] font-bold text-[#081120]">
                      <span>Qualidade / Compactação</span>
                      <span className="font-mono-tech text-[#0b3ba8]">{convQuality}%</span>
                    </label>
                    <input
                      type="range"
                      min={40}
                      max={100}
                      value={convQuality}
                      onChange={(e) => setConvQuality(Number(e.target.value))}
                      className="mt-2.5 w-full accent-[#0b3ba8]"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <label className="text-xs font-bold text-[#081120]">Converter para:</label>
                <select
                  value={convTargetFmt}
                  onChange={(e) => setConvTargetFmt(e.target.value as typeof convTargetFmt)}
                  className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-1.5 text-xs font-bold"
                >
                  {convKind === "image" ? (
                    <>
                      <option value="png">.PNG (Alta Nitidez)</option>
                      <option value="jpeg">.JPG (Compactado)</option>
                      <option value="webp">.WebP (Leve para Web)</option>
                      <option value="pdf">.PDF</option>
                    </>
                  ) : (
                    <option value="wav">.WAV (Áudio PCM sem perdas)</option>
                  )}
                </select>
                <input
                  ref={convFileRef}
                  type="file"
                  accept={convKind === "image" ? "image/*" : "audio/*"}
                  onChange={(e) => void handleRunConverterFile(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={convBusy}
                  onClick={() => convFileRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white"
                >
                  {convBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  Selecionar Arquivo e Converter
                </button>
              </div>
              {convStatus && <p className="text-xs font-semibold text-[#0b3ba8]">{convStatus}</p>}
            </div>
          ) : (
            <div className="space-y-3 rounded-2xl border border-[#e4ebf5] bg-[#f8fbff] p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <input type="text" value={convDocTitle} onChange={(e) => setConvDocTitle(e.target.value)} placeholder="Título do documento" className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-bold" />
                <select value={convTargetFmt} onChange={(e) => setConvTargetFmt(e.target.value as typeof convTargetFmt)} className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-bold">
                  <option value="pdf">Exportar .PDF</option>
                  <option value="html">Exportar .HTML</option>
                  <option value="md">Exportar .Markdown</option>
                </select>
              </div>
              <textarea rows={5} value={convDocText} onChange={(e) => setConvDocText(e.target.value)} placeholder="Cole aqui seu roteiro, artigo ou texto..." className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs" />
              <button type="button" onClick={handleConvertDocText} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white">
                <Download className="h-3.5 w-3.5" /> Converter e Baixar
              </button>
              {convStatus && <p className="text-xs font-semibold text-[#0b3ba8]">{convStatus}</p>}
            </div>
          )}
        </div>
      )}

      {/* 6. ESTÚDIO DE MINIATURAS PRO */}
      {tab === "thumbnail" && (() => {
        const libImageChoices = libraryItems
          .map((item) => ({
            id: item.id,
            title: item.title,
            kind: item.kind,
            url: getLibraryPreviewDataUrl(item),
          }))
          .filter((x) => Boolean(x.url));

        const showBgSection = thumbPanelSection === "all" || thumbPanelSection === "bg";
        const showTextSection = thumbPanelSection === "all" || thumbPanelSection === "text";
        const showExtrasSection = thumbPanelSection === "all" || thumbPanelSection === "extras";

        return (
          <div className="grid gap-6 rounded-3xl border border-[#e4ebf5] bg-white p-5 sm:p-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#081120]">Estúdio de Miniaturas PRO</h2>
                  <p className="text-[11px] text-[#5b6d87]">
                    Fundo em camadas, tipografia avançada, recortes, molduras e selos.
                  </p>
                </div>
                <span className="rounded-lg bg-[#dfeefd] px-2.5 py-1 font-mono-tech text-[10px] font-bold text-[#0b3ba8]">
                  {thumbFormat}
                </span>
              </div>

              {/* Quick Section Filter Tabs */}
              <div className="grid grid-cols-4 gap-1 rounded-2xl bg-[#f4f8fd] p-1 text-[11px] font-bold">
                {[
                  { id: "all" as const, label: "Tudo" },
                  { id: "bg" as const, label: "Fundo" },
                  { id: "text" as const, label: "Texto" },
                  { id: "extras" as const, label: "Foto & Extras" },
                ].map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setThumbPanelSection(sec.id)}
                    className={`cursor-pointer rounded-xl py-1.5 transition-colors ${
                      thumbPanelSection === sec.id
                        ? "bg-[#0b3ba8] text-white shadow-xs"
                        : "text-[#5b6d87] hover:text-[#081120]"
                    }`}
                  >
                    {sec.label}
                  </button>
                ))}
              </div>

              {/* 1. TEMAS & FORMATO */}
              <div className="space-y-2.5 rounded-2xl border border-[#e4ebf5] bg-[#f8fbff] p-3">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#5b6d87]">
                  Temas Prontos & Formato
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { name: "YouTube Impacto", bg: "#081120", grad: "#0B3BA8", acc: "#F59E0B", title: "#FFFFFF", eff: "rays" as const },
                    { name: "Neon Tech", bg: "#0B0719", grad: "#311068", acc: "#22D3EE", title: "#FFFFFF", eff: "grid" as const },
                    { name: "Luxo Editorial", bg: "#0A0A0C", grad: "#27272A", acc: "#FBBF24", title: "#FFFFFF", eff: "bokeh" as const },
                    { name: "Palco & Luz", bg: "#0A2558", grad: "#1E66C8", acc: "#FDE047", title: "#FFFFFF", eff: "spotlight" as const },
                    { name: "Oferta / Fogo", bg: "#450A0A", grad: "#B91C1C", acc: "#FACC15", title: "#FFFFFF", eff: "fire_sparks" as const },
                    { name: "Podcast Ação", bg: "#111827", grad: "#1E293B", acc: "#FB923C", title: "#FFFFFF", eff: "diagonal" as const },
                  ].map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        setThumbBgColor(preset.bg);
                        setThumbGradColor(preset.grad);
                        setThumbAccent(preset.acc);
                        setThumbTitleColor(preset.title);
                        setThumbBgEffect(preset.eff);
                      }}
                      className="cursor-pointer rounded-xl border border-[#dbe6f5] bg-white px-2 py-1.5 text-[11px] font-bold text-[#081120] hover:border-[#0b3ba8]"
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={thumbFormat}
                    onChange={(e) => setThumbFormat(e.target.value as typeof thumbFormat)}
                    className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-bold"
                  >
                    <option value="16:9">YouTube 16:9 (1280×720)</option>
                    <option value="9:16">Reels / Shorts 9:16</option>
                    <option value="1:1">Feed Quadrado 1:1</option>
                    <option value="4:5">Instagram Retrato 4:5</option>
                  </select>
                  <select
                    value={thumbLayout}
                    onChange={(e) => setThumbLayout(e.target.value as typeof thumbLayout)}
                    className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-bold"
                  >
                    <option value="split_right">Texto Esquerda + Foto Direita</option>
                    <option value="split_left">Foto Esquerda + Texto Direita</option>
                    <option value="centered">Centralizado Impacto</option>
                    <option value="bottom_banner">Foto Cheia + Faixa Inferior</option>
                  </select>
                </div>
              </div>

              {/* 2. IMAGENS E EFEITOS DE FUNDO */}
              {showBgSection && (
                <div className="space-y-3 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#0b3ba8]">
                      <ImageIcon className="h-3.5 w-3.5" /> Imagem & Cenário de Fundo
                    </span>
                    {thumbBgImageUrl && (
                      <button
                        type="button"
                        onClick={() => setThumbBgImageUrl("")}
                        className="cursor-pointer text-[11px] font-bold text-red-600 hover:underline"
                      >
                        Remover Fundo
                      </button>
                    )}
                  </div>

                  <input
                    ref={thumbBgUploadRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (!f) return;
                      const r = new FileReader();
                      r.onload = () => typeof r.result === "string" && setThumbBgImageUrl(r.result);
                      r.readAsDataURL(f);
                    }}
                    className="hidden"
                  />

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => thumbBgUploadRef.current?.click()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#0b3ba8] bg-white px-3 py-2 text-xs font-bold text-[#0b3ba8] hover:bg-[#dfeefd]"
                    >
                      <Upload className="h-3.5 w-3.5" /> {thumbBgImageUrl ? "Trocar Imagem de Fundo" : "Subir Imagem de Fundo"}
                    </button>

                    <select
                      value={thumbBgEffect}
                      onChange={(e) => setThumbBgEffect(e.target.value as typeof thumbBgEffect)}
                      className="flex-1 rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-2 text-xs font-bold"
                    >
                      <option value="rays">Cenário: Raios de Luz</option>
                      <option value="grid">Cenário: Grade Cyberpunk</option>
                      <option value="bokeh">Cenário: Bokeh & Luzes</option>
                      <option value="spotlight">Cenário: Holofote Palco</option>
                      <option value="diagonal">Cenário: Faixas Dinâmicas</option>
                      <option value="fire_sparks">Cenário: Faíscas Energia</option>
                      <option value="glow">Cenário: Brilho Suave</option>
                      <option value="clean">Cenário: Degradê Limpo</option>
                    </select>
                  </div>

                  {thumbBgImageUrl && (
                    <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#e4ebf5] bg-white p-2.5 text-[11px]">
                      <label className="font-semibold">
                        Escurecer / Cor ({thumbBgOverlay}%)
                        <input type="range" min={0} max={90} value={thumbBgOverlay} onChange={(e) => setThumbBgOverlay(Number(e.target.value))} className="w-full accent-[#0b3ba8]" />
                      </label>
                      <label className="font-semibold">
                        Desfoque Fundo ({thumbBgBlur}px)
                        <input type="range" min={0} max={20} value={thumbBgBlur} onChange={(e) => setThumbBgBlur(Number(e.target.value))} className="w-full accent-[#0b3ba8]" />
                      </label>
                      <label className="font-semibold">
                        Zoom Fundo ({thumbBgZoom}%)
                        <input type="range" min={100} max={180} value={thumbBgZoom} onChange={(e) => setThumbBgZoom(Number(e.target.value))} className="w-full accent-[#0b3ba8]" />
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="font-semibold">
                          X ({thumbBgPosX})
                          <input type="range" min={-50} max={50} value={thumbBgPosX} onChange={(e) => setThumbBgPosX(Number(e.target.value))} className="w-full accent-[#0b3ba8]" />
                        </label>
                        <label className="font-semibold">
                          Y ({thumbBgPosY})
                          <input type="range" min={-50} max={50} value={thumbBgPosY} onChange={(e) => setThumbBgPosY(Number(e.target.value))} className="w-full accent-[#0b3ba8]" />
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Colors & Vignette */}
                  <div className="grid grid-cols-5 gap-2">
                    <label className="text-center text-[10px] font-semibold">
                      <input type="color" value={thumbBgColor} onChange={(e) => setThumbBgColor(e.target.value)} className="h-7 w-full cursor-pointer border-0 bg-transparent" />
                      Cor 1
                    </label>
                    <label className="text-center text-[10px] font-semibold">
                      <input type="color" value={thumbGradColor} onChange={(e) => setThumbGradColor(e.target.value)} className="h-7 w-full cursor-pointer border-0 bg-transparent" />
                      Cor 2
                    </label>
                    <label className="text-center text-[10px] font-semibold">
                      <input type="color" value={thumbAccent} onChange={(e) => setThumbAccent(e.target.value)} className="h-7 w-full cursor-pointer border-0 bg-transparent" />
                      Destaque
                    </label>
                    <label className="text-center text-[10px] font-semibold">
                      <input type="color" value={thumbTitleColor} onChange={(e) => setThumbTitleColor(e.target.value)} className="h-7 w-full cursor-pointer border-0 bg-transparent" />
                      Texto
                    </label>
                    <label className="text-center text-[10px] font-semibold">
                      <input type="color" value={thumbStrokeColor} onChange={(e) => setThumbStrokeColor(e.target.value)} className="h-7 w-full cursor-pointer border-0 bg-transparent" />
                      Contorno
                    </label>
                  </div>

                  <label className="block text-[11px] font-semibold">
                    Vinheta Cinematográfica ({thumbVignette}%)
                    <input type="range" min={0} max={90} value={thumbVignette} onChange={(e) => setThumbVignette(Number(e.target.value))} className="mt-1 w-full accent-[#0b3ba8]" />
                  </label>
                </div>
              )}

              {/* 3. TEXTOS, TIPOGRAFIA & ESTILOS */}
              {showTextSection && (
                <div className="space-y-2.5 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#0b3ba8]">
                    <Type className="h-3.5 w-3.5" /> Textos, Fonte & Destaque
                  </span>

                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={thumbBadge}
                      onChange={(e) => setThumbBadge(e.target.value)}
                      placeholder="Etiqueta / Selo topo"
                      className="col-span-2 rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-bold"
                    />
                    <select
                      value={thumbBadgeStyle}
                      onChange={(e) => setThumbBadgeStyle(e.target.value as typeof thumbBadgeStyle)}
                      className="rounded-xl border border-[#dbe6f5] bg-white px-2 py-2 text-xs font-bold"
                    >
                      <option value="pill">Selo Pílula</option>
                      <option value="slant">Selo Inclinado</option>
                      <option value="outline">Selo Contorno</option>
                      <option value="square">Selo Reto</option>
                    </select>
                  </div>

                  <textarea
                    rows={2}
                    value={thumbTitle}
                    onChange={(e) => setThumbTitle(e.target.value)}
                    placeholder="Chamada principal em destaque"
                    className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-bold"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={thumbSubtitle}
                      onChange={(e) => setThumbSubtitle(e.target.value)}
                      placeholder="Subtítulo complementar"
                      className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={thumbFooterTag}
                      onChange={(e) => setThumbFooterTag(e.target.value)}
                      placeholder="Rodapé / @seucanal"
                      className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={thumbFont}
                      onChange={(e) => setThumbFont(e.target.value as typeof thumbFont)}
                      className="rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-2 text-xs font-bold"
                    >
                      <option value="Manrope">Manrope</option>
                      <option value="Impact">Impacto</option>
                      <option value="Montserrat">Montserrat</option>
                      <option value="Arial Black">Arial Black</option>
                      <option value="Oswald">Oswald</option>
                      <option value="Georgia">Georgia</option>
                    </select>
                    <select
                      value={thumbTextStyleMode}
                      onChange={(e) => setThumbTextStyleMode(e.target.value as typeof thumbTextStyleMode)}
                      className="rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-2 text-xs font-bold"
                    >
                      <option value="stroke">Contorno + Sombra</option>
                      <option value="highlight_box">Caixa de Destaque</option>
                      <option value="neon_glow">Brilho Neon</option>
                      <option value="clean_shadow">Sombra Limpa</option>
                    </select>
                    <select
                      value={thumbTextAlign}
                      onChange={(e) => setThumbTextAlign(e.target.value as typeof thumbTextAlign)}
                      className="rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-2 text-xs font-bold"
                    >
                      <option value="auto">Alinhamento Auto</option>
                      <option value="left">Esquerda</option>
                      <option value="center">Centro</option>
                      <option value="right">Direita</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#e4ebf5] bg-white p-2.5 text-[11px]">
                    <label className="font-semibold">
                      Tamanho ({thumbFontScale}%)
                      <input type="range" min={65} max={140} value={thumbFontScale} onChange={(e) => setThumbFontScale(Number(e.target.value))} className="w-full accent-[#0b3ba8]" />
                    </label>
                    <label className="font-semibold">
                      Espaçamento Linha ({thumbLineHeight}%)
                      <input type="range" min={92} max={140} value={thumbLineHeight} onChange={(e) => setThumbLineHeight(Number(e.target.value))} className="w-full accent-[#0b3ba8]" />
                    </label>
                    <label className="font-semibold">
                      Contorno ({thumbStrokeWidth}px)
                      <input type="range" min={0} max={22} value={thumbStrokeWidth} onChange={(e) => setThumbStrokeWidth(Number(e.target.value))} className="w-full accent-[#0b3ba8]" />
                    </label>
                    <label className="font-semibold">
                      Posição Vertical ({thumbTextOffsetY}px)
                      <input type="range" min={-160} max={160} value={thumbTextOffsetY} onChange={(e) => setThumbTextOffsetY(Number(e.target.value))} className="w-full accent-[#0b3ba8]" />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-3 text-[11px] font-semibold">
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input type="checkbox" checked={thumbUppercase} onChange={(e) => setThumbUppercase(e.target.checked)} className="accent-[#0b3ba8]" />
                      Tudo Maiúsculo
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input type="checkbox" checked={thumbHighlightLastLine} onChange={(e) => setThumbHighlightLastLine(e.target.checked)} className="accent-[#0b3ba8]" />
                      Destacar Última Linha
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input type="checkbox" checked={thumbSubtitleBg} onChange={(e) => setThumbSubtitleBg(e.target.checked)} className="accent-[#0b3ba8]" />
                      Faixa no Subtítulo
                    </label>
                  </div>
                </div>
              )}

              {/* 4. FOTO/RECORTE, LOGO, SELOS, MOLDURA & BIBLIOTECA */}
              {showExtrasSection && (
                <div className="space-y-3 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#0b3ba8]">
                    <Layers className="h-3.5 w-3.5" /> Foto/Recorte, Selos & Moldura
                  </span>

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={thumbSticker}
                      onChange={(e) => setThumbSticker(e.target.value as typeof thumbSticker)}
                      className="rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-2 text-xs font-bold"
                    >
                      <option value="play">Selo: Play</option>
                      <option value="fire">Selo: HOT</option>
                      <option value="star">Selo: TOP</option>
                      <option value="live">Selo: AO VIVO</option>
                      <option value="new">Selo: NOVO</option>
                      <option value="percent">Selo: 100%</option>
                      <option value="arrow">Selo: Seta &gt;&gt;&gt;</option>
                      <option value="none">Sem selo</option>
                    </select>
                    <select
                      value={thumbBorderStyle}
                      onChange={(e) => setThumbBorderStyle(e.target.value as typeof thumbBorderStyle)}
                      className="rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-2 text-xs font-bold"
                    >
                      <option value="none">Sem Moldura</option>
                      <option value="solid">Moldura Sólida</option>
                      <option value="glow">Moldura Neon Glow</option>
                      <option value="double">Moldura Dupla</option>
                    </select>
                  </div>

                  {/* Upload Subject & Channel Logo */}
                  <input
                    ref={thumbUploadRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (!f) return;
                      const r = new FileReader();
                      r.onload = () => typeof r.result === "string" && setThumbSubjectUrl(r.result);
                      r.readAsDataURL(f);
                    }}
                    className="hidden"
                  />
                  <input
                    ref={thumbLogoUploadRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (!f) return;
                      const r = new FileReader();
                      r.onload = () => typeof r.result === "string" && setThumbChannelLogoUrl(r.result);
                      r.readAsDataURL(f);
                    }}
                    className="hidden"
                  />

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => thumbUploadRef.current?.click()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-bold hover:border-[#0b3ba8]"
                    >
                      <Layers className="h-3.5 w-3.5 text-[#0b3ba8]" /> {thumbSubjectUrl ? "Trocar Foto/Recorte" : "Subir Foto / Recorte"}
                    </button>
                    <button
                      type="button"
                      onClick={() => thumbLogoUploadRef.current?.click()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-bold hover:border-[#0b3ba8]"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#0b3ba8]" /> {thumbChannelLogoUrl ? "Trocar Logo Canal" : "Subir Logo Canal"}
                    </button>
                    {thumbChannelLogoUrl && (
                      <button
                        type="button"
                        onClick={() => setThumbChannelLogoUrl("")}
                        className="cursor-pointer rounded-xl px-2 py-2 text-xs font-bold text-red-600"
                      >
                        Remover Logo
                      </button>
                    )}
                  </div>

                  {/* Subject Image Controls when loaded */}
                  {thumbSubjectUrl && (
                    <div className="space-y-2 rounded-xl border border-[#e4ebf5] bg-white p-2.5 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#0b3ba8]">Ajustes da Foto / Recorte</span>
                        <button type="button" onClick={() => setThumbSubjectUrl("")} className="cursor-pointer font-bold text-red-600">
                          Remover Foto
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <label>
                          Zoom ({thumbImgScale}%)
                          <input type="range" min={50} max={180} value={thumbImgScale} onChange={(e) => setThumbImgScale(Number(e.target.value))} className="w-full accent-[#0b3ba8]" />
                        </label>
                        <label>
                          Pos. X ({thumbImgOffsetX})
                          <input type="range" min={-100} max={100} value={thumbImgOffsetX} onChange={(e) => setThumbImgOffsetX(Number(e.target.value))} className="w-full accent-[#0b3ba8]" />
                        </label>
                        <label>
                          Pos. Y ({thumbImgOffsetY})
                          <input type="range" min={-100} max={100} value={thumbImgOffsetY} onChange={(e) => setThumbImgOffsetY(Number(e.target.value))} className="w-full accent-[#0b3ba8]" />
                        </label>
                      </div>
                      <div className="flex flex-wrap gap-3 font-semibold">
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                          <input type="checkbox" checked={thumbImgGlow} onChange={(e) => setThumbImgGlow(e.target.checked)} className="accent-[#0b3ba8]" />
                          Brilho atrás
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                          <input type="checkbox" checked={thumbImgOutline} onChange={(e) => setThumbImgOutline(e.target.checked)} className="accent-[#0b3ba8]" />
                          Contorno Sticker
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                          <input type="checkbox" checked={thumbImgFlipX} onChange={(e) => setThumbImgFlipX(e.target.checked)} className="accent-[#0b3ba8]" />
                          Espelhar Lado
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Import Image Directly From Library */}
                  {libImageChoices.length > 0 && (
                    <div className="space-y-1.5 rounded-xl border border-[#e4ebf5] bg-white p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#081120]">Usar imagem da Minha Biblioteca:</span>
                        <select
                          value={thumbLibTarget}
                          onChange={(e) => setThumbLibTarget(e.target.value as typeof thumbLibTarget)}
                          className="rounded-lg border border-[#dbe6f5] px-2 py-1 text-[10px] font-bold text-[#0b3ba8]"
                        >
                          <option value="bg">Como Fundo</option>
                          <option value="subject">Como Foto/Recorte</option>
                          <option value="logo">Como Logo Canal</option>
                        </select>
                      </div>
                      <div className="flex gap-1.5 overflow-x-auto pb-1">
                        {libImageChoices.slice(0, 10).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              if (thumbLibTarget === "bg") setThumbBgImageUrl(item.url);
                              else if (thumbLibTarget === "logo") setThumbChannelLogoUrl(item.url);
                              else setThumbSubjectUrl(item.url);
                            }}
                            title={item.title}
                            className="shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[#dbe6f5] bg-[#f8fbff] p-1 text-left transition-colors hover:border-[#0b3ba8]"
                          >
                            <img src={item.url} alt={item.title} className="h-11 w-16 rounded object-cover" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {brandKits.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {brandKits.map((k) => (
                        <button
                          key={k.id}
                          type="button"
                          onClick={() => {
                            setThumbBgColor(k.primaryHex);
                            setThumbGradColor(k.backgroundHex);
                            setThumbAccent(k.accentHex);
                            if (k.logoDataUrl) setThumbChannelLogoUrl(k.logoDataUrl);
                          }}
                          className="cursor-pointer rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0b3ba8]"
                        >
                          Aplicar Marca: {k.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Export & Handoff Actions */}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    const canvas = thumbCanvasRef.current;
                    if (!canvas) return;
                    const dataUrl = canvas.toDataURL("image/png");
                    const blob = await (await fetch(dataUrl)).blob();
                    downloadBlob(blob, getSafeFilename(thumbTitle || "miniatura", "png"));
                    onSaveToLibrary({
                      id: `thumb-${Date.now()}`,
                      kind: "thumbnail",
                      title: thumbTitle || "Miniatura Digital",
                      subtitle: `Miniatura ${thumbFormat}`,
                      createdAt: new Date().toISOString(),
                      payload: { title: thumbTitle, dataUrl },
                    });
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white"
                >
                  <Download className="h-3.5 w-3.5" /> Baixar PNG & Salvar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const canvas = thumbCanvasRef.current;
                    if (!canvas) return;
                    onHandoffMedia({
                      id: `thumb-ed-${Date.now()}`,
                      title: thumbTitle || "Miniatura Editável",
                      mediaType: "image",
                      dataUrl: canvas.toDataURL("image/png"),
                      target: "photo_studio",
                    });
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#dfeefd] px-3 py-2 text-xs font-bold text-[#0b3ba8]"
                >
                  <Wand2 className="h-3.5 w-3.5" /> Editar em Camadas
                </button>
                <button
                  type="button"
                  onClick={() => setThumbShowSafeGuide((v) => !v)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold ${
                    thumbShowSafeGuide
                      ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                      : "border-[#dbe6f5] bg-white text-[#5b6d87]"
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" /> Margem Segura
                </button>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center rounded-2xl bg-[#f4f8fd] p-4 lg:col-span-7">
              <div className="relative inline-flex max-w-full items-center justify-center">
                <canvas ref={thumbCanvasRef} className="max-h-[460px] max-w-full rounded-xl shadow-lg" />
                {thumbShowSafeGuide && (
                  <div className="pointer-events-none absolute inset-4 rounded-lg border-2 border-dashed border-amber-400/85">
                    <span className="absolute top-1 left-2 rounded bg-slate-950/70 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-amber-300">
                      ÁREA SEGURA (NÃO SAI NO DOWNLOAD)
                    </span>
                  </div>
                )}
              </div>
              <p className="mt-3 text-[11px] text-[#5b6d87]">
                Prévia em tempo real ({thumbFormat === "16:9" ? "1280×720" : thumbFormat === "9:16" ? "1080×1920" : thumbFormat === "4:5" ? "1080×1350" : "1080×1080"} px)
              </p>
            </div>
          </div>
        );
      })()}

      {/* 7-12 UTILITÁRIOS DA CENTRAL DE FERRAMENTAS */}
      {tab === "qr_barcode" && <QrBarcodeTool onSaveToLibrary={onSaveToLibrary} />}
      {tab === "ocr" && <OcrExtractorTool />}
      {tab === "palettes" && <PaletteFontsTool />}
      {tab === "dimensions" && <DimensionsCalculatorTool />}
      {tab === "watermark" && <WatermarkTool onSaveToLibrary={onSaveToLibrary} />}
      {tab === "organizer" && (
        <FileOrganizerTool
          libraryItems={libraryItems}
          onMoveFolder={(id, folder) => onMoveFolder?.(id, folder)}
        />
      )}
    </div>
  );
}
