import { useCallback, useEffect, useRef, useState } from "react";
import {
  Ban,
  Camera,
  CameraOff,
  Check,
  Copy,
  Download,
  Eye,
  FlipHorizontal2,
  Globe,
  ImagePlus,
  KeyRound,
  Lock,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  Palette,
  PhoneOff,
  Play,
  Radio,
  RefreshCw,
  Send,
  Share2,
  Shield,
  Sparkles,
  Trash2,
  UserSquare2,
  Video,
  X,
} from "lucide-react";
import type { DigitalLiveChatMessage, DigitalLiveSession, UserAchievementUnlock } from "../../types/studio";
import { safeFetchJson } from "../../lib/api";
import { SmartAudioWaves } from "../fx/SmartAudioWaves";

export type LiveSourceMode = "camera" | "themed_screen" | "screen";
export type LiveThemeStyleId =
  | "auto"
  | "tech_ia"
  | "design"
  | "musica"
  | "negocios"
  | "games"
  | "podcast"
  | "educacao";

interface ThemeVisualConfig {
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  accent: string;
  glow: string;
  badgeText: string;
  pattern: "grid" | "waves" | "orbs" | "bars" | "cards";
}

interface DigitalLiveSectionProps {
  activeActorId: string;
  canAct: boolean;
  isCreator: boolean;
  darkMode?: boolean;
  initialLiveId?: string;
  initialInviteCode?: string;
  onConsumeInitialLive?: () => void;
  onPromptSignIn: () => void;
  showNotice: (type: "ok" | "error", text: string) => void;
  onAchievement?: (ach: UserAchievementUnlock) => void;
}

const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

const LIVE_THEME_STYLES: Array<{ id: LiveThemeStyleId; label: string }> = [
  { id: "auto", label: "Automático do Tema" },
  { id: "tech_ia", label: "IA & Tecnologia" },
  { id: "design", label: "Design & Arte" },
  { id: "musica", label: "Música & Áudio" },
  { id: "negocios", label: "Negócios & Vendas" },
  { id: "podcast", label: "Podcast & Entrevista" },
  { id: "educacao", label: "Aula & Estudo" },
  { id: "games", label: "Games & Neon" },
];

function resolveThemeVisualConfig(
  styleId: LiveThemeStyleId,
  category: string,
  title: string,
  topic: string,
  customColors?: { bgStart?: string; bgEnd?: string; accent?: string; textHighlight?: string },
): ThemeVisualConfig {
  const combined = `${category} ${title} ${topic}`.toLowerCase();
  let effective: Exclude<LiveThemeStyleId, "auto"> =
    styleId === "auto" ? "tech_ia" : styleId;

  if (styleId === "auto") {
    if (/(design|arte|logo|banner|ph digital|ilustr|criativ|foto)/.test(combined)) {
      effective = "design";
    } else if (/(músic|music|som|beat|show|canto|dj|áudio)/.test(combined)) {
      effective = "musica";
    } else if (/(negóc|venda|marketing|empresa|dinheiro|loja|lançamento|tráfego)/.test(combined)) {
      effective = "negocios";
    } else if (/(podcast|bate-papo|entrevista|conversa|talk)/.test(combined)) {
      effective = "podcast";
    } else if (/(aula|estudo|curso|aprender|dica|tutorial|ensino|prova)/.test(combined)) {
      effective = "educacao";
    } else if (/(game|jogo|stream|play|cyber|neon|rpg)/.test(combined)) {
      effective = "games";
    } else {
      effective = "tech_ia";
    }
  }

  const presets: Record<Exclude<LiveThemeStyleId, "auto">, ThemeVisualConfig> = {
    tech_ia: {
      bgStart: "#040b1c",
      bgMid: "#0b3ba8",
      bgEnd: "#081533",
      accent: "#38bdf8",
      glow: "rgba(56, 189, 248, 0.24)",
      badgeText: "TECNOLOGIA & I.A",
      pattern: "grid",
    },
    design: {
      bgStart: "#0f1035",
      bgMid: "#3b28cc",
      bgEnd: "#162447",
      accent: "#60a5fa",
      glow: "rgba(129, 140, 248, 0.26)",
      badgeText: "DESIGN & CRIAÇÃO",
      pattern: "orbs",
    },
    musica: {
      bgStart: "#120624",
      bgMid: "#5b21b6",
      bgEnd: "#090d24",
      accent: "#f472b6",
      glow: "rgba(244, 114, 182, 0.24)",
      badgeText: "MÚSICA & ÁUDIO",
      pattern: "waves",
    },
    negocios: {
      bgStart: "#051426",
      bgMid: "#0c356a",
      bgEnd: "#031b29",
      accent: "#34d399",
      glow: "rgba(52, 211, 153, 0.2)",
      badgeText: "NEGÓCIOS & ESTRATÉGIA",
      pattern: "bars",
    },
    podcast: {
      bgStart: "#140b1f",
      bgMid: "#311042",
      bgEnd: "#090e1f",
      accent: "#a78bfa",
      glow: "rgba(167, 139, 250, 0.24)",
      badgeText: "PODCAST & CONVERSA",
      pattern: "waves",
    },
    educacao: {
      bgStart: "#061936",
      bgMid: "#0b3ba8",
      bgEnd: "#0a2554",
      accent: "#7dd3fc",
      glow: "rgba(125, 211, 252, 0.22)",
      badgeText: "AULA & CONHECIMENTO",
      pattern: "cards",
    },
    games: {
      bgStart: "#070716",
      bgMid: "#2e1065",
      bgEnd: "#04162c",
      accent: "#22d3ee",
      glow: "rgba(34, 211, 238, 0.26)",
      badgeText: "GAMING & CYBER",
      pattern: "grid",
    },
  };

  const base = presets[effective];
  return {
    ...base,
    bgStart: customColors?.bgStart || base.bgStart,
    bgEnd: customColors?.bgEnd || base.bgEnd,
    accent: customColors?.accent || base.accent,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  if (typeof ctx.roundRect === "function") {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

interface ThemedCanvasRenderConfig {
  title: string;
  category: string;
  topic: string;
  ticker: string;
  hostHandle: string;
  styleId: LiveThemeStyleId;
  bgImage?: HTMLImageElement | null;
  customColors?: { bgStart?: string; bgEnd?: string; accent?: string; textHighlight?: string };
  pipVideo?: HTMLVideoElement | null;
  mirrorPip?: boolean;
  startedAtMs?: number;
}

function renderThemedBroadcastFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  cfg: ThemedCanvasRenderConfig,
) {
  const theme = resolveThemeVisualConfig(
    cfg.styleId,
    cfg.category,
    cfg.title,
    cfg.topic,
    cfg.customColors,
  );

  // 1. Base gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, theme.bgStart);
  grad.addColorStop(0.55, theme.bgMid);
  grad.addColorStop(1, theme.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // 2. Optional AI SVG or uploaded custom background image
  if (cfg.bgImage && cfg.bgImage.complete && cfg.bgImage.naturalWidth > 0) {
    const imgRatio = cfg.bgImage.naturalWidth / cfg.bgImage.naturalHeight;
    const canvasRatio = width / height;
    let dw = width;
    let dh = height;
    let dx = 0;
    let dy = 0;
    if (imgRatio > canvasRatio) {
      dw = height * imgRatio;
      dx = (width - dw) / 2;
    } else {
      dh = width / imgRatio;
      dy = (height - dh) / 2;
    }
    ctx.save();
    ctx.globalAlpha = 0.82;
    ctx.drawImage(cfg.bgImage, dx, dy, dw, dh);
    ctx.restore();

    const scrim = ctx.createLinearGradient(0, 0, 0, height);
    scrim.addColorStop(0, "rgba(4, 11, 28, 0.48)");
    scrim.addColorStop(0.6, "rgba(4, 11, 28, 0.35)");
    scrim.addColorStop(1, "rgba(4, 11, 28, 0.82)");
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  } else {
    // Procedural themed studio motion graphics
    const pulse = 0.5 + 0.5 * Math.sin(t / 800);
    ctx.fillStyle = theme.glow;
    ctx.beginPath();
    ctx.arc(240 + Math.sin(t / 1500) * 50, 190, 210 + pulse * 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(width - 210, height - 170 + Math.cos(t / 1400) * 35, 250, 0, Math.PI * 2);
    ctx.fill();

    if (theme.pattern === "grid") {
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.lineWidth = 1;
      for (let x = 0; x < width; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    } else if (theme.pattern === "waves") {
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 2.5;
      for (let w = 0; w < 3; w++) {
        ctx.beginPath();
        for (let x = 0; x <= width; x += 24) {
          const y = height * 0.62 + w * 26 + Math.sin(x * 0.008 + t / 700 + w) * 28;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else if (theme.pattern === "cards") {
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, 56, 138, width - 112, height - 255, 28);
      ctx.stroke();
    }
  }

  // 3. Top broadcast bar (AO VIVO + Theme badge + Live clock)
  ctx.fillStyle = "#e11d48";
  drawRoundedRect(ctx, 56, 44, 146, 42, 12);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 19px system-ui, sans-serif";
  ctx.fillText("AO VIVO", 84, 72);

  const badgeLabel = `${(cfg.category || theme.badgeText).toUpperCase()} · COMUNIDADE DIGITAL`;
  ctx.font = "700 16px system-ui, sans-serif";
  const badgeW = Math.min(540, ctx.measureText(badgeLabel).width + 44);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  drawRoundedRect(ctx, 218, 44, badgeW, 42, 12);
  ctx.fill();
  ctx.fillStyle = theme.accent;
  ctx.fillText(badgeLabel, 240, 71);

  const elapsedSec = cfg.startedAtMs ? Math.max(0, Math.floor((Date.now() - cfg.startedAtMs) / 1000)) : 0;
  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const secs = String(elapsedSec % 60).padStart(2, "0");
  ctx.fillStyle = "rgba(8,17,32,0.68)";
  drawRoundedRect(ctx, width - 178, 44, 122, 42, 12);
  ctx.fill();
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "700 18px monospace";
  ctx.fillText(`${mins}:${secs}`, width - 146, 72);

  // 4. Main Theme Card Text
  const textMaxW = cfg.pipVideo && cfg.pipVideo.readyState >= 2 ? width - 460 : width - 120;
  ctx.fillStyle = theme.accent;
  ctx.font = "700 22px system-ui, sans-serif";
  ctx.fillText(`@${cfg.hostHandle || "criador"} apresenta`, 60, 168);

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 50px system-ui, sans-serif";
  const titleLines = wrapCanvasText(ctx, cfg.title || "Transmissão ao Vivo", textMaxW, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, 60, 232 + idx * 62);
  });

  const topicY = 232 + titleLines.length * 62 + 24;
  if (cfg.topic.trim()) {
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.font = "600 26px system-ui, sans-serif";
    const topicLines = wrapCanvasText(ctx, cfg.topic, textMaxW, 3);
    topicLines.forEach((line, idx) => {
      ctx.fillText(line, 60, topicY + idx * 36);
    });
  }

  // 5. Animated spectrum visualizer (left-bottom)
  const bars = 18;
  const barBaseY = height - 92;
  for (let i = 0; i < bars; i++) {
    const h = 14 + Math.abs(Math.sin(t / 230 + i * 0.5)) * 48;
    ctx.fillStyle = i % 2 === 0 ? theme.accent : "#ffffff";
    ctx.globalAlpha = i % 2 === 0 ? 0.92 : 0.48;
    drawRoundedRect(ctx, 60 + i * 28, barBaseY - h, 16, h, 6);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 6. Optional Host Facecam PiP (Bottom-Right Corner)
  if (cfg.pipVideo && cfg.pipVideo.readyState >= 2 && cfg.pipVideo.videoWidth > 0) {
    const pipW = 310;
    const pipH = 210;
    const pipX = width - pipW - 48;
    const pipY = height - pipH - 86;

    ctx.save();
    drawRoundedRect(ctx, pipX, pipY, pipW, pipH, 24);
    ctx.clip();

    const vidW = cfg.pipVideo.videoWidth;
    const vidH = cfg.pipVideo.videoHeight;
    const vidRatio = vidW / vidH;
    const boxRatio = pipW / pipH;
    let sx = 0;
    let sy = 0;
    let sw = vidW;
    let sh = vidH;
    if (vidRatio > boxRatio) {
      sw = vidH * boxRatio;
      sx = (vidW - sw) / 2;
    } else {
      sh = vidW / boxRatio;
      sy = (vidH - sh) / 2;
    }

    if (cfg.mirrorPip) {
      ctx.translate(pipX + pipW, pipY);
      ctx.scale(-1, 1);
      ctx.drawImage(cfg.pipVideo, sx, sy, sw, sh, 0, 0, pipW, pipH);
    } else {
      ctx.drawImage(cfg.pipVideo, sx, sy, sw, sh, pipX, pipY, pipW, pipH);
    }
    ctx.restore();

    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, pipX, pipY, pipW, pipH, 24);
    ctx.stroke();

    ctx.fillStyle = "rgba(8,17,32,0.82)";
    drawRoundedRect(ctx, pipX + 12, pipY + pipH - 36, 150, 26, 8);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 13px system-ui, sans-serif";
    ctx.fillText(`@${cfg.hostHandle || "host"}`, pipX + 22, pipY + pipH - 18);
  }

  // 7. Bottom ticker bar
  ctx.fillStyle = "rgba(5, 11, 24, 0.86)";
  ctx.fillRect(0, height - 56, width, 56);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, height - 56, 8, 56);
  ctx.fillStyle = "#f1f5f9";
  ctx.font = "700 18px system-ui, sans-serif";
  const tickerText =
    cfg.ticker.trim() ||
    `I.A DO DIGITAL · ${cfg.title || "Transmissão Ao Vivo"} · Participe pelo chat!`;
  ctx.fillText(tickerText.slice(0, 86), 28, height - 22);
}

export function DigitalLiveSection({
  activeActorId,
  canAct,
  isCreator,
  darkMode,
  initialLiveId,
  initialInviteCode,
  onConsumeInitialLive,
  onPromptSignIn,
  showNotice,
}: DigitalLiveSectionProps) {
  const [lives, setLives] = useState<DigitalLiveSession[]>([]);
  const [activeLive, setActiveLive] = useState<DigitalLiveSession | null>(null);
  const [activeInviteCode, setActiveInviteCode] = useState<string>(initialInviteCode || "");
  const [viewerCount, setViewerCount] = useState(0);
  const [liveMessages, setLiveMessages] = useState<DigitalLiveChatMessage[]>([]);
  const [reactionCounts, setReactionCounts] = useState<Record<string, number>>({});
  const [chatInput, setChatInput] = useState("");
  const [connectingStream, setConnectingStream] = useState(false);
  const [captureLabel, setCaptureLabel] = useState<string>("");
  const [streamVersion, setStreamVersion] = useState(0);
  const [copiedLiveLinkId, setCopiedLiveLinkId] = useState("");
  const [cameraError, setCameraError] = useState("");
  const [cameraPermissionState, setCameraPermissionState] = useState<
    "granted" | "prompt" | "denied" | "unavailable"
  >("prompt");

  // Free WebRTC Camera API & Recording state
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedVideoId, setSelectedVideoId] = useState("");
  const [selectedAudioId, setSelectedAudioId] = useState("");
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [mirrorCamera, setMirrorCamera] = useState(true);
  const [micMuted, setMicMuted] = useState(false);
  const [camPaused, setCamPaused] = useState(false);
  const [includeFacePiP, setIncludeFacePiP] = useState(true);
  const [modalCameraActive, setModalCameraActive] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [hasRecordedVideo, setHasRecordedVideo] = useState(false);

  // Themed Live Screen Studio state
  const [themeTopic, setThemeTopic] = useState("");
  const [themeStyleId, setThemeStyleId] = useState<LiveThemeStyleId>("auto");
  const [themeTicker, setThemeTicker] = useState("");
  const [generatingThemeAi, setGeneratingThemeAi] = useState(false);
  const [customThemeBgUrl, setCustomThemeBgUrl] = useState<string | null>(null);
  const [aiThemeColors, setAiThemeColors] = useState<{
    bgStart?: string;
    bgEnd?: string;
    accent?: string;
    textHighlight?: string;
  } | null>(null);

  // Private room gate modal
  const [pendingPrivateLive, setPendingPrivateLive] = useState<DigitalLiveSession | null>(null);
  const [inviteCodeInput, setInviteCodeInput] = useState(initialInviteCode || "");
  const [inviteError, setInviteError] = useState("");

  // Create / Schedule Live modal
  const [createOpen, setCreateOpen] = useState(false);
  const [liveTitle, setLiveTitle] = useState("");
  const [liveDescription, setLiveDescription] = useState("");
  const [liveCoverUrl, setLiveCoverUrl] = useState("");
  const [liveRecordingConsent, setLiveRecordingConsent] = useState(false);
  const [expandedCamera, setExpandedCamera] = useState(false);
  const [liveCategory, setLiveCategory] = useState("Tecnologia");
  const [liveVisibility, setLiveVisibility] = useState<"public" | "private">("public");
  const [liveSchedule, setLiveSchedule] = useState("");
  const [sourceKind, setSourceKind] = useState<LiveSourceMode>("camera");
  const [creatingLive, setCreatingLive] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const modalCameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const modalThemeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeBgInputRef = useRef<HTMLInputElement | null>(null);

  const modalPreviewStreamRef = useRef<MediaStream | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pipCameraStreamRef = useRef<MediaStream | null>(null);
  const pipVideoElRef = useRef<HTMLVideoElement | null>(null);
  const stopCanvasRef = useRef<(() => void) | null>(null);
  const aiBgImageRef = useRef<HTMLImageElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const sseRef = useRef<EventSource | null>(null);
  const clientIdRef = useRef<string>(
    activeActorId || `viewer-${Math.random().toString(36).slice(2, 8)}`,
  );
  const autoOpenedInitialRef = useRef<string>("");

  // Keep latest theme config in a ref so the live Canvas animation reflects changes immediately without restarting stream!
  const themeLiveConfigRef = useRef<ThemedCanvasRenderConfig>({
    title: "",
    category: "Tecnologia",
    topic: "",
    ticker: "",
    hostHandle: "criador",
    styleId: "auto",
    bgImage: null,
    customColors: undefined,
    pipVideo: null,
    mirrorPip: true,
    startedAtMs: Date.now(),
  });

  useEffect(() => {
    themeLiveConfigRef.current = {
      title: activeLive?.title || liveTitle || "Transmissão ao Vivo",
      category: activeLive?.category || liveCategory || "Tecnologia",
      topic: themeTopic,
      ticker: themeTicker,
      hostHandle: activeLive?.hostHandle || "criador",
      styleId: themeStyleId,
      bgImage: aiBgImageRef.current,
      customColors: aiThemeColors || undefined,
      pipVideo: pipVideoElRef.current,
      mirrorPip: mirrorCamera,
      startedAtMs: activeLive ? Date.parse(activeLive.startedAt) || Date.now() : Date.now(),
    };
  }, [
    activeLive,
    liveTitle,
    liveCategory,
    themeTopic,
    themeTicker,
    themeStyleId,
    aiThemeColors,
    mirrorCamera,
    customThemeBgUrl,
    streamVersion,
  ]);

  useEffect(() => {
    if (activeActorId) clientIdRef.current = activeActorId;
  }, [activeActorId]);

  // Load SVG/Image into aiBgImageRef whenever customThemeBgUrl changes
  useEffect(() => {
    if (!customThemeBgUrl) {
      aiBgImageRef.current = null;
      return;
    }
    const img = new Image();
    img.onload = () => {
      aiBgImageRef.current = img;
      themeLiveConfigRef.current.bgImage = img;
    };
    img.src = customThemeBgUrl;
  }, [customThemeBgUrl]);

  const refreshMediaDevices = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const vids = devices.filter((d) => d.kind === "videoinput");
      const auds = devices.filter((d) => d.kind === "audioinput");
      setVideoDevices(vids);
      setAudioDevices(auds);
      if (vids.length > 0) {
        setSelectedVideoId((cur) => (vids.some((v) => v.deviceId === cur) ? cur : vids[0].deviceId));
      }
      if (auds.length > 0) {
        setSelectedAudioId((cur) => (auds.some((a) => a.deviceId === cur) ? cur : auds[0].deviceId));
      }
    } catch {
      // ignore permission restricted enumerate
    }
  }, []);

  const stopModalCameraPreview = useCallback(() => {
    if (modalPreviewStreamRef.current) {
      for (const t of modalPreviewStreamRef.current.getTracks()) t.stop();
      modalPreviewStreamRef.current = null;
    }
    if (modalCameraVideoRef.current) {
      modalCameraVideoRef.current.srcObject = null;
    }
    setModalCameraActive(false);
  }, []);

  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraPermissionState("unavailable");
      return;
    }
    if (!navigator.permissions?.query) return;
    let mounted = true;
    let permStatus: PermissionStatus | null = null;
    void navigator.permissions
      .query({ name: "camera" as PermissionName })
      .then((status) => {
        if (!mounted) return;
        permStatus = status;
        setCameraPermissionState(
          status.state === "granted"
            ? "granted"
            : status.state === "denied"
            ? "denied"
            : "prompt",
        );
        status.onchange = () => {
          if (!mounted) return;
          setCameraPermissionState(
            status.state === "granted"
              ? "granted"
              : status.state === "denied"
              ? "denied"
              : "prompt",
          );
          if (status.state === "granted") {
            setCameraError("");
          }
        };
      })
      .catch(() => {
        // Safari/Firefox may reject camera query
      });
    return () => {
      mounted = false;
      if (permStatus) permStatus.onchange = null;
    };
  }, []);

  const describeCameraError = useCallback((err: unknown): string => {
    const name = err instanceof DOMException ? err.name : (err as { name?: string })?.name || "";
    const message = err instanceof Error ? err.message : String(err || "");
    if (
      name === "NotAllowedError" ||
      name === "PermissionDeniedError" ||
      name === "SecurityError" ||
      /denied|permission|notallowed|policy/i.test(message)
    ) {
      return "Permissão de câmera bloqueada pelo navegador ou dispositivo. Clique no ícone de cadeado na barra de endereço, permita Câmera e Microfone e clique em Tentar Novamente.";
    }
    if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      return "Nenhuma câmera conectada foi encontrada neste aparelho. Conecte uma webcam ou use o modo Tela pelo Tema.";
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      return "Sua câmera está sendo usada por outro aplicativo ou guia. Feche outros apps de vídeo e tente novamente.";
    }
    if (name === "OverconstrainedError") {
      return "A câmera selecionada não aceitou a configuração desejada. Clique em Tentar Novamente para usar o ajuste automático.";
    }
    return "Não foi possível abrir a câmera agora. Verifique se a permissão está liberada no navegador e tente novamente.";
  }, []);

  const requestCameraStream = useCallback(
    async (
      videoId: string,
      audioId: string,
      facing: "user" | "environment",
      wantAudio: boolean,
    ): Promise<{ stream: MediaStream; hasAudio: boolean }> => {
      const audioConstraint: boolean | MediaTrackConstraints = wantAudio
        ? audioId
          ? { deviceId: { ideal: audioId } }
          : true
        : false;
      const attempts: Array<{ video: boolean | MediaTrackConstraints; audio: boolean | MediaTrackConstraints }> = [];
      if (videoId) {
        attempts.push({
          video: { deviceId: { exact: videoId }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: audioConstraint,
        });
      }
      attempts.push({
        video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: audioConstraint,
      });
      attempts.push({ video: true, audio: audioConstraint });
      if (wantAudio) {
        attempts.push({ video: { facingMode: { ideal: facing } }, audio: false });
        attempts.push({ video: true, audio: false });
      }
      let lastErr: unknown = null;
      for (const constraints of attempts) {
        try {
          const s = await navigator.mediaDevices.getUserMedia(constraints);
          return { stream: s, hasAudio: s.getAudioTracks().length > 0 };
        } catch (err) {
          lastErr = err;
          const errName = err instanceof DOMException ? err.name : (err as { name?: string })?.name || "";
          // If explicitly denied by user/policy, retrying stricter/looser constraints won't help
          if (errName === "NotAllowedError" || errName === "PermissionDeniedError" || errName === "SecurityError") {
            throw err;
          }
        }
      }
      throw lastErr || new Error("Camera unavailable");
    },
    [],
  );

  const startModalCameraPreview = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraPermissionState("unavailable");
      setCameraError("Seu navegador não suporta a API de Câmera WebRTC neste ambiente.");
      return;
    }
    setCameraError("");
    stopModalCameraPreview();
    try {
      const { stream } = await requestCameraStream(selectedVideoId, selectedAudioId, facingMode, false);
      modalPreviewStreamRef.current = stream;
      setModalCameraActive(true);
      setCameraPermissionState("granted");
      await refreshMediaDevices();
      if (modalCameraVideoRef.current) {
        modalCameraVideoRef.current.srcObject = stream;
        void modalCameraVideoRef.current.play().catch(() => undefined);
      }
    } catch (err) {
      const name = err instanceof DOMException ? err.name : (err as { name?: string })?.name || "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
        setCameraPermissionState("denied");
      }
      const msg = describeCameraError(err);
      setCameraError(msg);
      showNotice("error", msg);
    }
  }, [
    describeCameraError,
    facingMode,
    refreshMediaDevices,
    requestCameraStream,
    selectedAudioId,
    selectedVideoId,
    showNotice,
    stopModalCameraPreview,
  ]);

  // Attach modal camera preview stream after video node mounts
  useEffect(() => {
    if (createOpen && modalCameraActive && modalCameraVideoRef.current && modalPreviewStreamRef.current) {
      modalCameraVideoRef.current.srcObject = modalPreviewStreamRef.current;
      void modalCameraVideoRef.current.play().catch(() => undefined);
    }
  }, [createOpen, modalCameraActive, sourceKind]);

  // Clean up modal camera preview when modal closes
  useEffect(() => {
    if (!createOpen) {
      stopModalCameraPreview();
    }
  }, [createOpen, stopModalCameraPreview]);

  // Live animated preview canvas inside the Create Modal when "Tela do Tema" is selected
  useEffect(() => {
    if (!createOpen || sourceKind !== "themed_screen") return;
    const canvas = modalThemeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    const startTs = Date.now();
    const renderPreview = (now: number) => {
      renderThemedBroadcastFrame(ctx, canvas.width, canvas.height, now, {
        title: liveTitle || "Título da Sua Live",
        category: liveCategory,
        topic: themeTopic || "Apresentação interativa ao vivo com a comunidade",
        ticker: themeTicker,
        hostHandle: "voce",
        styleId: themeStyleId,
        bgImage: aiBgImageRef.current,
        customColors: aiThemeColors || undefined,
        pipVideo: null,
        startedAtMs: startTs,
      });
      raf = window.requestAnimationFrame(renderPreview);
    };
    raf = window.requestAnimationFrame(renderPreview);
    return () => window.cancelAnimationFrame(raf);
  }, [createOpen, sourceKind, liveTitle, liveCategory, themeTopic, themeTicker, themeStyleId, aiThemeColors, customThemeBgUrl]);

  const handleGenerateAiThemeScreen = async () => {
    const titleVal = (activeLive?.title || liveTitle).trim();
    const catVal = activeLive?.category || liveCategory;
    if (!titleVal && !themeTopic.trim()) {
      showNotice("error", "Digite um título ou tema da Live para a IA criar a tela.");
      return;
    }
    setGeneratingThemeAi(true);
    try {
      const res = await safeFetchJson<{
        svgCode: string;
        bgStart: string;
        bgEnd: string;
        accent: string;
        textHighlight: string;
        tagline: string;
        ticker: string;
      }>("/api/live/theme-screen", {
        method: "POST",
        body: JSON.stringify({
          title: titleVal,
          category: catVal,
          topic: themeTopic.trim() || titleVal,
          styleName: LIVE_THEME_STYLES.find((s) => s.id === themeStyleId)?.label || catVal,
        }),
      });
      const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(res.svgCode)}`;
      setCustomThemeBgUrl(svgDataUrl);
      setAiThemeColors({
        bgStart: res.bgStart,
        bgEnd: res.bgEnd,
        accent: res.accent,
        textHighlight: res.textHighlight,
      });
      if (!themeTopic.trim() && res.tagline) setThemeTopic(res.tagline);
      if (!themeTicker.trim() && res.ticker) setThemeTicker(res.ticker);
      showNotice("ok", "Tela personalizada gerada com sucesso a partir do tema da Live!");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Não foi possível gerar a tela com IA.");
    } finally {
      setGeneratingThemeAi(false);
    }
  };

  const handleUploadThemeBackground = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("Falha ao ler imagem."));
        reader.onload = () => resolve(String(reader.result || ""));
        reader.readAsDataURL(file);
      });
      setCustomThemeBgUrl(dataUrl);
      showNotice("ok", "Imagem aplicada ao fundo da tela da Live!");
    } catch {
      showNotice("error", "Não foi possível carregar essa imagem.");
    }
    e.target.value = "";
  };

  const buildShareUrl = useCallback((live: DigitalLiveSession, codeOverride?: string) => {
    const base =
      typeof window !== "undefined" ? `${window.location.origin}/comunidade` : "/comunidade";
    const params = new URLSearchParams({ live: live.id });
    const code = codeOverride || live.inviteCode;
    if (live.visibility === "private" && code) {
      params.set("invite", code);
    }
    return `${base}?${params.toString()}`;
  }, []);

  const handleCopyShareLink = useCallback(
    async (live: DigitalLiveSession, codeOverride?: string) => {
      const shareUrl = buildShareUrl(live, codeOverride);
      try {
        if (navigator.share) {
          await navigator.share({
            title: `${live.title} — Digital Live`,
            text:
              live.visibility === "private"
                ? `Convite para minha Live privada: ${live.title}`
                : `Assista minha Live ao vivo na Comunidade Digital: ${live.title}`,
            url: shareUrl,
          });
        } else {
          await navigator.clipboard.writeText(shareUrl);
        }
        setCopiedLiveLinkId(live.id);
        window.setTimeout(() => setCopiedLiveLinkId(""), 2200);
        showNotice(
          "ok",
          live.visibility === "private"
            ? "Link exclusivo da sala privada copiado!"
            : "Link da Live copiado para compartilhar!",
        );
      } catch {
        try {
          await navigator.clipboard.writeText(shareUrl);
          setCopiedLiveLinkId(live.id);
          window.setTimeout(() => setCopiedLiveLinkId(""), 2200);
          showNotice("ok", "Link da Live copiado!");
        } catch {
          showNotice("error", "Não foi possível copiar o link.");
        }
      }
    },
    [buildShareUrl, showNotice],
  );

  const loadLives = useCallback(
    async (liveIdHint?: string, inviteHint?: string) => {
      try {
        const params = new URLSearchParams();
        if (liveIdHint) params.set("liveId", liveIdHint);
        const effInvite = inviteHint || activeInviteCode;
        if (effInvite) params.set("inviteCode", effInvite);
        const qs = params.toString() ? `?${params.toString()}` : "";
        const res = await safeFetchJson<{ lives: DigitalLiveSession[] }>(`/api/live${qs}`);
        setLives(res.lives || []);
        return res.lives || [];
      } catch {
        return [];
      }
    },
    [activeInviteCode],
  );

  useEffect(() => {
    void loadLives(initialLiveId, initialInviteCode);
  }, [loadLives, initialLiveId, initialInviteCode]);

  const cleanupBroadcast = useCallback(() => {
    sseRef.current?.close();
    sseRef.current = null;
    for (const pc of peersRef.current.values()) {
      pc.close();
    }
    peersRef.current.clear();
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    if (stopCanvasRef.current) {
      stopCanvasRef.current();
      stopCanvasRef.current = null;
    }
    if (pipCameraStreamRef.current) {
      for (const track of pipCameraStreamRef.current.getTracks()) track.stop();
      pipCameraStreamRef.current = null;
    }
    if (pipVideoElRef.current) {
      pipVideoElRef.current.srcObject = null;
      pipVideoElRef.current = null;
    }
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) track.stop();
      localStreamRef.current = null;
    }
    setCaptureLabel("");
    setRecordingSeconds(0);
  }, []);

  useEffect(() => {
    return () => {
      cleanupBroadcast();
      stopModalCameraPreview();
    };
  }, [cleanupBroadcast, stopModalCameraPreview]);

  // Live REC timer while host is capturing
  useEffect(() => {
    if (!activeLive || activeLive.status !== "live" || !localStreamRef.current) return;
    const isHost = Boolean(activeActorId && activeLive.hostId === activeActorId);
    if (!isHost && !isCreator) return;
    const timer = window.setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeLive, activeActorId, isCreator, streamVersion]);

  // Ensure local <video> always receives stream AFTER React mounts activeLive UI
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
      void localVideoRef.current.play().catch(() => undefined);
    }
  }, [activeLive?.id, streamVersion]);

  const createThemedCanvasBroadcast = useCallback(
    (audioStream?: MediaStream | null, pipVideo?: HTMLVideoElement | null) => {
      const canvas = document.createElement("canvas");
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext("2d");
      let rafId = 0;
      let stopped = false;

      const draw = (t: number) => {
        if (stopped || !ctx) return;
        const cfg = {
          ...themeLiveConfigRef.current,
          pipVideo: pipVideo || themeLiveConfigRef.current.pipVideo,
        };
        renderThemedBroadcastFrame(ctx, canvas.width, canvas.height, t, cfg);
        rafId = window.requestAnimationFrame(draw);
      };
      rafId = window.requestAnimationFrame(draw);

      const canvasStream = canvas.captureStream(24);
      if (audioStream) {
        for (const track of audioStream.getAudioTracks()) {
          canvasStream.addTrack(track);
        }
      }
      return {
        stream: canvasStream,
        stopCanvas: () => {
          stopped = true;
          window.cancelAnimationFrame(rafId);
          for (const track of audioStream?.getTracks() || []) {
            track.stop();
          }
        },
      };
    },
    [],
  );

  const startHostMediaCapture = useCallback(
    async (live: DigitalLiveSession, mode: LiveSourceMode, pipEnabledOverride?: boolean) => {
      setConnectingStream(true);
      setCameraError("");
      stopModalCameraPreview();

      const usePip = pipEnabledOverride ?? includeFacePiP;

      try {
        if (stopCanvasRef.current) {
          stopCanvasRef.current();
          stopCanvasRef.current = null;
        }
        if (pipCameraStreamRef.current) {
          for (const t of pipCameraStreamRef.current.getTracks()) t.stop();
          pipCameraStreamRef.current = null;
        }
        if (pipVideoElRef.current) {
          pipVideoElRef.current.srcObject = null;
          pipVideoElRef.current = null;
        }
        if (localStreamRef.current) {
          for (const t of localStreamRef.current.getTracks()) t.stop();
          localStreamRef.current = null;
        }

        let stream: MediaStream | null = null;
        let label = "";

        const videoConstraint: MediaTrackConstraints = selectedVideoId
          ? { deviceId: { exact: selectedVideoId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } };
        const audioConstraint: boolean | MediaTrackConstraints = selectedAudioId
          ? { deviceId: { ideal: selectedAudioId } }
          : true;

        if (mode === "themed_screen") {
          let audioStream: MediaStream | null = null;
          let pipVideo: HTMLVideoElement | null = null;

          if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
            if (usePip) {
              try {
                const { stream: camMic, hasAudio } = await requestCameraStream(
                  selectedVideoId,
                  selectedAudioId,
                  facingMode,
                  true,
                );
                pipCameraStreamRef.current = camMic;
                setCameraPermissionState("granted");
                setCameraError("");
                const vEl = document.createElement("video");
                vEl.playsInline = true;
                vEl.muted = true;
                vEl.autoplay = true;
                vEl.srcObject = camMic;
                await vEl.play().catch(() => undefined);
                pipVideoElRef.current = vEl;
                pipVideo = vEl;
                if (hasAudio) {
                  audioStream = new MediaStream(camMic.getAudioTracks());
                }
                label = "Tela do Tema + Seu Rosto (PiP)";
              } catch {
                // try mic only
              }
            }
            if (!audioStream) {
              try {
                audioStream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint });
                label = "Tela criada pelo Tema + Microfone";
              } catch {
                label = "Tela criada pelo Tema da Live";
              }
            }
          } else {
            label = "Tela criada pelo Tema da Live";
          }

          const themed = createThemedCanvasBroadcast(audioStream, pipVideo);
          stream = themed.stream;
          stopCanvasRef.current = themed.stopCanvas;
        } else if (typeof navigator !== "undefined" && navigator.mediaDevices) {
          if (mode === "screen" && typeof navigator.mediaDevices.getDisplayMedia === "function") {
            try {
              stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
              label = "Compartilhando tela do dispositivo";
            } catch {
              const themed = createThemedCanvasBroadcast(null, null);
              stream = themed.stream;
              stopCanvasRef.current = themed.stopCanvas;
              label = "Tela criada pelo Tema (fallback de tela)";
            }
          }

          if (!stream && mode === "camera" && typeof navigator.mediaDevices.getUserMedia === "function") {
            try {
              const res = await requestCameraStream(
                selectedVideoId,
                selectedAudioId,
                facingMode,
                true,
              );
              stream = res.stream;
              setCameraPermissionState("granted");
              setCameraError("");
              label = res.hasAudio
                ? "Câmera facial e microfone ativos"
                : "Câmera facial ativa (sem áudio)";
              await refreshMediaDevices();
            } catch (camErr) {
              const errName =
                camErr instanceof DOMException
                  ? camErr.name
                  : (camErr as { name?: string })?.name || "";
              if (
                errName === "NotAllowedError" ||
                errName === "PermissionDeniedError" ||
                errName === "SecurityError"
              ) {
                setCameraPermissionState("denied");
              }
              setCameraError(describeCameraError(camErr));
              let micOnly: MediaStream | null = null;
              try {
                micOnly = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint });
              } catch {
                // no mic either
              }
              const themed = createThemedCanvasBroadcast(micOnly, null);
              stream = themed.stream;
              stopCanvasRef.current = themed.stopCanvas;
              label = micOnly ? "Tela pelo Tema + Microfone" : "Tela criada pelo Tema da Live";
            }
          }
        }

        if (!stream) {
          const themed = createThemedCanvasBroadcast(null, null);
          stream = themed.stream;
          stopCanvasRef.current = themed.stopCanvas;
          label = "Tela criada pelo Tema da Live";
        }

        // Respect mute/camera toggles
        for (const t of stream.getAudioTracks()) t.enabled = !micMuted;
        if (mode === "camera") {
          for (const t of stream.getVideoTracks()) t.enabled = !camPaused;
        }

        localStreamRef.current = stream;
        setSourceKind(mode);
        setCaptureLabel(label);
        setRecordingSeconds(0);
        setHasRecordedVideo(false);
        setStreamVersion((v) => v + 1);

        // Update any active WebRTC peers with new tracks
        for (const pc of peersRef.current.values()) {
          const senders = pc.getSenders();
          for (const track of stream.getTracks()) {
            const matching = senders.find((s) => s.track?.kind === track.kind);
            if (matching) {
              await matching.replaceTrack(track).catch(() => undefined);
            } else {
              pc.addTrack(track, stream);
            }
          }
        }

        if (recorderRef.current && recorderRef.current.state !== "inactive") {
          try {
            recorderRef.current.stop();
          } catch {
            // ignore
          }
        }
        if (typeof MediaRecorder !== "undefined") {
          try {
            recordedChunksRef.current = [];
            const rec = new MediaRecorder(stream);
            rec.ondataavailable = (ev) => {
              if (ev.data.size > 0) {
                recordedChunksRef.current.push(ev.data);
                setHasRecordedVideo(true);
              }
            };
            rec.start(1500);
            recorderRef.current = rec;
          } catch {
            // ignore unsupported codec edge case
          }
        }
      } finally {
        setConnectingStream(false);
      }
    },
    [
      camPaused,
      createThemedCanvasBroadcast,
      describeCameraError,
      facingMode,
      includeFacePiP,
      micMuted,
      refreshMediaDevices,
      requestCameraStream,
      selectedAudioId,
      selectedVideoId,
      stopModalCameraPreview,
    ],
  );

  const handleToggleMicMute = () => {
    const next = !micMuted;
    setMicMuted(next);
    if (localStreamRef.current) {
      for (const t of localStreamRef.current.getAudioTracks()) t.enabled = !next;
    }
    if (pipCameraStreamRef.current) {
      for (const t of pipCameraStreamRef.current.getAudioTracks()) t.enabled = !next;
    }
  };

  const handleToggleCamPause = () => {
    const next = !camPaused;
    setCamPaused(next);
    if (localStreamRef.current && sourceKind === "camera") {
      for (const t of localStreamRef.current.getVideoTracks()) t.enabled = !next;
    }
    if (pipCameraStreamRef.current) {
      for (const t of pipCameraStreamRef.current.getVideoTracks()) t.enabled = !next;
    }
  };

  const handleFlipCameraFacing = async () => {
    const nextFacing = facingMode === "user" ? "environment" : "user";
    setFacingMode(nextFacing);
    setSelectedVideoId("");
    if (activeLive && activeLive.status === "live") {
      await startHostMediaCapture(activeLive, sourceKind);
    }
  };

  const handleDownloadRecording = () => {
    if (recorderRef.current && recorderRef.current.state === "recording") {
      try {
        recorderRef.current.requestData();
      } catch {
        // ignore
      }
    }
    const chunks = recordedChunksRef.current;
    if (!chunks || chunks.length === 0) {
      showNotice("error", "Aguarde alguns segundos de transmissão para baixar o vídeo.");
      return;
    }
    const blob = new Blob(chunks, { type: "video/webm" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `live-${(activeLive?.title || "gravacao").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.webm`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    showNotice("ok", "Gravação da sua Live baixada em WebM!");
  };

  const enterLiveRoom = useCallback(
    async (
      live: DigitalLiveSession,
      startHostCapture = false,
      mode: LiveSourceMode = "camera",
      inviteCodeOverride?: string,
    ) => {
      const effectiveInvite = (inviteCodeOverride || live.inviteCode || activeInviteCode || "").trim().toUpperCase();
      const isHost = Boolean(activeActorId && live.hostId === activeActorId);

      // Verify permission first if private live and not host/creator
      if (live.visibility === "private" && !isHost && !isCreator) {
        try {
          const joinRes = await safeFetchJson<{ ok: boolean; live: DigitalLiveSession }>(
            `/api/live/${live.id}/join`,
            {
              method: "POST",
              body: JSON.stringify({
                inviteCode: effectiveInvite,
                actAsUserId: activeActorId || undefined,
              }),
            },
          );
          live = joinRes.live;
          if (effectiveInvite) setActiveInviteCode(effectiveInvite);
        } catch (err) {
          setPendingPrivateLive(live);
          setInviteError(err instanceof Error ? err.message : "Código de convite inválido.");
          return;
        }
      }

      cleanupBroadcast();
      setPendingPrivateLive(null);
      setInviteError("");
      setActiveLive(live);
      setViewerCount(live.viewerIds.length);
      setLiveMessages(live.chatMessages || []);
      setReactionCounts(live.reactionCounts || {});

      const myClientId = clientIdRef.current;

      if (startHostCapture && (isHost || isCreator) && live.status === "live") {
        await startHostMediaCapture(live, mode);
      }

      if (live.status !== "live") return;

      const sseParams = new URLSearchParams({ clientId: myClientId });
      if (effectiveInvite) sseParams.set("inviteCode", effectiveInvite);
      const sse = new EventSource(`/api/live/${live.id}/events?${sseParams.toString()}`);
      sseRef.current = sse;

      sse.addEventListener("viewers", (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data) as { viewerCount: number };
          setViewerCount(data.viewerCount || 0);
        } catch {
          // ignore
        }
      });

      sse.addEventListener("chat", (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data) as { message: DigitalLiveChatMessage };
          if (data.message) {
            setLiveMessages((prev) => [...prev.filter((m) => m.id !== data.message.id), data.message]);
          }
        } catch {
          // ignore
        }
      });

      sse.addEventListener("reaction", (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data) as { reactionCounts: Record<string, number> };
          if (data.reactionCounts) setReactionCounts(data.reactionCounts);
        } catch {
          // ignore
        }
      });

      sse.addEventListener("live_ended", () => {
        showNotice("ok", "A transmissão ao vivo foi encerrada pelo host.");
        cleanupBroadcast();
        setActiveLive((cur) => (cur ? { ...cur, status: "ended" } : null));
        void loadLives();
      });

      sse.addEventListener("signal", async (ev) => {
        try {
          const sig = JSON.parse((ev as MessageEvent).data) as {
            signalType: "viewer_join" | "offer" | "answer" | "ice";
            fromId: string;
            targetId?: string;
            sdp?: RTCSessionDescriptionInit;
            candidate?: RTCIceCandidateInit;
          };
          if (sig.fromId === myClientId) return;

          if (sig.signalType === "viewer_join" && (isHost || isCreator) && localStreamRef.current) {
            peersRef.current.get(sig.fromId)?.close();
            const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
            peersRef.current.set(sig.fromId, pc);
            for (const track of localStreamRef.current.getTracks()) {
              pc.addTrack(track, localStreamRef.current);
            }
            pc.onicecandidate = (iceEv) => {
              if (iceEv.candidate) {
                void safeFetchJson(`/api/live/${live.id}/signal`, {
                  method: "POST",
                  body: JSON.stringify({
                    signalType: "ice",
                    fromId: myClientId,
                    targetId: sig.fromId,
                    candidate: iceEv.candidate.toJSON(),
                  }),
                }).catch(() => undefined);
              }
            };
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            await safeFetchJson(`/api/live/${live.id}/signal`, {
              method: "POST",
              body: JSON.stringify({
                signalType: "offer",
                fromId: myClientId,
                targetId: sig.fromId,
                sdp: offer,
              }),
            });
          } else if (sig.signalType === "offer" && !isHost && sig.targetId === myClientId && sig.sdp) {
            peersRef.current.get(sig.fromId)?.close();
            const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
            peersRef.current.set(sig.fromId, pc);
            pc.ontrack = (trackEv) => {
              if (remoteVideoRef.current && trackEv.streams[0]) {
                remoteVideoRef.current.srcObject = trackEv.streams[0];
                void remoteVideoRef.current.play().catch(() => undefined);
              }
            };
            pc.onicecandidate = (iceEv) => {
              if (iceEv.candidate) {
                void safeFetchJson(`/api/live/${live.id}/signal`, {
                  method: "POST",
                  body: JSON.stringify({
                    signalType: "ice",
                    fromId: myClientId,
                    targetId: sig.fromId,
                    candidate: iceEv.candidate.toJSON(),
                  }),
                }).catch(() => undefined);
              }
            };
            await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await safeFetchJson(`/api/live/${live.id}/signal`, {
              method: "POST",
              body: JSON.stringify({
                signalType: "answer",
                fromId: myClientId,
                targetId: sig.fromId,
                sdp: answer,
              }),
            });
          } else if (sig.signalType === "answer" && (isHost || isCreator) && sig.targetId === myClientId && sig.sdp) {
            const pc = peersRef.current.get(sig.fromId);
            if (pc) await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
          } else if (sig.signalType === "ice" && sig.targetId === myClientId && sig.candidate) {
            const pc = peersRef.current.get(sig.fromId);
            if (pc) await pc.addIceCandidate(new RTCIceCandidate(sig.candidate));
          }
        } catch {
          // ignore signaling errors
        }
      });

      if (!isHost) {
        const requestOffer = () => {
          void safeFetchJson(`/api/live/${live.id}/signal`, {
            method: "POST",
            body: JSON.stringify({ signalType: "viewer_join", fromId: myClientId }),
          }).catch(() => undefined);
        };
        sse.onopen = () => {
          requestOffer();
          window.setTimeout(() => {
            if (!remoteVideoRef.current?.srcObject) {
              requestOffer();
            }
          }, 1500);
        };
      }
    },
    [activeActorId, activeInviteCode, cleanupBroadcast, isCreator, loadLives, showNotice, startHostMediaCapture],
  );

  // Auto-open live room when arrived via shared /comunidade?live=ID&invite=CODE URL
  useEffect(() => {
    if (!initialLiveId || autoOpenedInitialRef.current === initialLiveId) return;
    const target = lives.find((l) => l.id === initialLiveId);
    if (!target) return;
    autoOpenedInitialRef.current = initialLiveId;
    const isHost = Boolean(activeActorId && target.hostId === activeActorId);
    void enterLiveRoom(target, isHost, sourceKind, initialInviteCode);
    onConsumeInitialLive?.();
  }, [initialLiveId, initialInviteCode, lives, activeActorId, sourceKind, enterLiveRoom, onConsumeInitialLive]);

  const handleCreateLive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    if (!liveTitle.trim()) return;
    setCreatingLive(true);
    try {
      const res = await safeFetchJson<{ live: DigitalLiveSession; achievement?: UserAchievementUnlock | null }>("/api/live", {
        method: "POST",
        body: JSON.stringify({
          title: liveTitle.trim(),
          description: liveDescription.trim() || undefined,
          coverUrl: liveCoverUrl || undefined,
          category: liveCategory,
          visibility: liveVisibility,
          recordingConsent: liveRecordingConsent,
          scheduledFor: liveSchedule ? new Date(liveSchedule).toISOString() : undefined,
          actAsUserId: activeActorId || undefined,
        }),
      });
      if (res.achievement) {
        window.dispatchEvent(new CustomEvent("ia-digital:achievement", { detail: res.achievement }));
      }
      setLives((prev) => [res.live, ...prev]);
      setCreateOpen(false);
      setLiveTitle("");
      setLiveDescription("");
      setLiveCoverUrl("");
      setLiveSchedule("");
      if (res.live.status === "live") {
        await enterLiveRoom(res.live, true, sourceKind, res.live.inviteCode);
        showNotice(
          "ok",
          res.live.visibility === "private"
            ? "Live privada iniciada! Copie o link exclusivo para convidar quem você quiser."
            : "Live Digital iniciada ao vivo! Compartilhe o link com sua audiência.",
        );
      } else {
        showNotice("ok", "Live agendada com sucesso!");
      }
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao iniciar live.");
    } finally {
      setCreatingLive(false);
    }
  };

  const handleStartScheduledLive = async (live: DigitalLiveSession) => {
    try {
      const res = await safeFetchJson<{ live: DigitalLiveSession }>(`/api/live/${live.id}/start`, {
        method: "POST",
        body: JSON.stringify({ actAsUserId: activeActorId || undefined }),
      });
      setLives((prev) => prev.map((item) => (item.id === res.live.id ? res.live : item)));
      await enterLiveRoom(res.live, true, sourceKind, res.live.inviteCode);
      showNotice("ok", "Transmissão agendada iniciada ao vivo!");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao iniciar transmissão.");
    }
  };

  const handleEndLive = async () => {
    if (!activeLive) return;
    const blobs = recordedChunksRef.current;
    try {
      if (blobs.length > 0 && activeLive.recordingConsent) {
        const blob = new Blob(blobs, { type: "video/webm" });
        if (blob.size > 0 && blob.size < 95 * 1024 * 1024) {
          const dataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.readAsDataURL(blob);
          });
          await safeFetchJson(`/api/live/${activeLive.id}/recording`, {
            method: "POST",
            body: JSON.stringify({
              recordingUrl: dataUrl,
              recordingConsent: true,
              actAsUserId: activeActorId || undefined,
            }),
          }).catch(() => undefined);
        }
      }
      const res = await safeFetchJson<{ live: DigitalLiveSession }>(`/api/live/${activeLive.id}/end`, {
        method: "POST",
        body: JSON.stringify({ actAsUserId: activeActorId || undefined }),
      });
      cleanupBroadcast();
      setActiveLive(res.live);
      void loadLives();
      showNotice("ok", "Transmissão encerrada e replay salvo.");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao encerrar live.");
    }
  };

  const handleDeleteLive = async (liveId: string) => {
    try {
      const qs = activeActorId ? `?actAsUserId=${encodeURIComponent(activeActorId)}` : "";
      await safeFetchJson(`/api/live/${liveId}${qs}`, { method: "DELETE" });
      setLives((prev) => prev.filter((l) => l.id !== liveId));
      if (activeLive?.id === liveId) {
        cleanupBroadcast();
        setActiveLive(null);
      }
      showNotice("ok", "Transmissão removida.");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao remover transmissão.");
    }
  };

  const handleModerateChatUser = async (
    targetUserId: string,
    action: "mute" | "ban" | "mod",
    handle: string,
  ) => {
    if (!activeLive) return;
    try {
      const res = await safeFetchJson<{ live: DigitalLiveSession }>(
        `/api/live/${activeLive.id}/moderate`,
        {
          method: "POST",
          body: JSON.stringify({
            userId: targetUserId,
            action,
            actAsUserId: activeActorId || undefined,
          }),
        },
      );
      setActiveLive(res.live);
      showNotice(
        "ok",
        action === "mute"
          ? `@${handle} silenciado no chat.`
          : action === "ban"
          ? `@${handle} bloqueado desta Live.`
          : `@${handle} agora é moderador da Live.`,
      );
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao moderar usuário.");
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLive || !chatInput.trim()) return;
    if (!canAct) {
      onPromptSignIn();
      return;
    }
    try {
      await safeFetchJson(`/api/live/${activeLive.id}/chat`, {
        method: "POST",
        body: JSON.stringify({ text: chatInput.trim(), actAsUserId: activeActorId || undefined }),
      });
      setChatInput("");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao comentar.");
    }
  };

  const handleSendReaction = async (emoji: string) => {
    if (!activeLive) return;
    try {
      const res = await safeFetchJson<{ reactionCounts: Record<string, number> }>(
        `/api/live/${activeLive.id}/react`,
        { method: "POST", body: JSON.stringify({ emoji }) },
      );
      setReactionCounts(res.reactionCounts);
    } catch {
      // ignore
    }
  };

  const cardSurface = darkMode
    ? "border-slate-700 bg-slate-900 text-slate-100"
    : "border-[#dbe6f5] bg-white text-[#081120]";

  const formatTimer = (secs: number) =>
    `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;

  if (activeLive) {
    const isHost = Boolean(activeActorId && activeLive.hostId === activeActorId);
    const canManageRoom = isHost || isCreator;
    const isPrivate = activeLive.visibility === "private";
    const shareUrl = buildShareUrl(activeLive);

    return (
      <div className="space-y-4">
        <div className={`overflow-hidden rounded-3xl border shadow-xs ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4ebf5] px-5 py-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              {activeLive.status === "live" && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 font-mono-tech text-[10px] font-extrabold text-white">
                  <Radio className="h-3 w-3 animate-pulse" /> AO VIVO
                </span>
              )}
              {activeLive.status === "live" && canManageRoom && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#081120] px-2.5 py-1 font-mono-tech text-[10px] font-extrabold text-rose-400">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
                  REC {formatTimer(recordingSeconds)}
                </span>
              )}
              {isPrivate && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#081120] px-2.5 py-1 font-mono-tech text-[10px] font-extrabold text-sky-300">
                  <Lock className="h-3 w-3" /> SALA PRIVADA
                </span>
              )}
              <div className="min-w-0">
                <h3 className="truncate font-display text-base font-extrabold">{activeLive.title}</h3>
                <p className="text-[11px] text-[#64748b]">
                  @{activeLive.hostHandle} · {viewerCount} assistindo agora
                  {captureLabel ? ` · ${captureLabel}` : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyShareLink(activeLive)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#dfeefd] px-3 py-2 text-xs font-extrabold text-[#0b3ba8] hover:bg-[#cbe2fc]"
              >
                {copiedLiveLinkId === activeLive.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" /> Link copiado!
                  </>
                ) : (
                  <>
                    <Share2 className="h-3.5 w-3.5" /> Copiar link da Live
                  </>
                )}
              </button>

              {canManageRoom && activeLive.status === "live" && (
                <>
                  <button
                    type="button"
                    onClick={() => void startHostMediaCapture(activeLive, "camera")}
                    title="Gravar meu rosto com Câmera e Microfone"
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-bold ${
                      sourceKind === "camera"
                        ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                        : "border-[#dbe6f5] hover:bg-[#f4f8fd]"
                    }`}
                  >
                    <Camera className="h-3.5 w-3.5" /> Câmera (Rosto)
                  </button>
                  <button
                    type="button"
                    onClick={() => void startHostMediaCapture(activeLive, "themed_screen")}
                    title="Criar Tela baseada no Tema da Live"
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-bold ${
                      sourceKind === "themed_screen"
                        ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                        : "border-[#dbe6f5] hover:bg-[#f4f8fd]"
                    }`}
                  >
                    <Palette className="h-3.5 w-3.5" /> Tela do Tema
                  </button>
                  <button
                    type="button"
                    onClick={() => void startHostMediaCapture(activeLive, "screen")}
                    title="Compartilhar Tela do Dispositivo"
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-bold ${
                      sourceKind === "screen"
                        ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                        : "border-[#dbe6f5] hover:bg-[#f4f8fd]"
                    }`}
                  >
                    <Monitor className="h-3.5 w-3.5" /> Compartilhar Tela
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleEndLive()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-extrabold text-white"
                  >
                    <PhoneOff className="h-3.5 w-3.5" /> Encerrar Live
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  cleanupBroadcast();
                  setActiveLive(null);
                }}
                className="cursor-pointer rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs font-bold"
              >
                Sair da sala
              </button>
            </div>
          </div>

          {/* Barra com link de compartilhamento e código da sala privada */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4ebf5] bg-[#f8fbff] px-5 py-2 text-[11px] text-[#334155]">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span className="shrink-0 font-bold text-[#0b3ba8]">Link da transmissão:</span>
              <span className="truncate font-mono-tech text-[#52627a]">{shareUrl}</span>
            </div>
            {isPrivate && activeLive.inviteCode && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#0b3ba8] px-2.5 py-0.5 font-mono-tech text-[11px] font-extrabold text-white">
                <KeyRound className="h-3 w-3" /> Código: {activeLive.inviteCode}
              </span>
            )}
          </div>

          {/* Controles avançados de Câmera & Estúdio de Tela do Tema para o Host */}
          {canManageRoom && activeLive.status === "live" && (
            <div className="space-y-2.5 border-b border-[#e4ebf5] bg-white px-5 py-3 text-xs text-[#081120]">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleMicMute}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold ${
                    micMuted ? "border-rose-300 bg-rose-50 text-rose-700" : "border-[#dbe6f5] bg-[#f8fafc] text-[#081120]"
                  }`}
                >
                  {micMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5 text-[#0b3ba8]" />}
                  {micMuted ? "Mic Mutado" : "Mic Ativo"}
                </button>

                {(sourceKind === "camera" || (sourceKind === "themed_screen" && includeFacePiP)) && (
                  <>
                    <button
                      type="button"
                      onClick={handleToggleCamPause}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold ${
                        camPaused ? "border-amber-300 bg-amber-50 text-amber-700" : "border-[#dbe6f5] bg-[#f8fafc]"
                      }`}
                    >
                      {camPaused ? <CameraOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5 text-[#0b3ba8]" />}
                      {camPaused ? "Câmera Pausada" : "Câmera Ligada"}
                    </button>

                    <button
                      type="button"
                      onClick={() => setMirrorCamera((v) => !v)}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold ${
                        mirrorCamera ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]" : "border-[#dbe6f5] bg-[#f8fafc]"
                      }`}
                    >
                      <FlipHorizontal2 className="h-3.5 w-3.5" /> Espelhar
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleFlipCameraFacing()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-2.5 py-1.5 text-[11px] font-bold hover:bg-[#f4f8fd]"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-[#0b3ba8]" />
                      {facingMode === "user" ? "Frontal" : "Traseira"}
                    </button>
                  </>
                )}

                {videoDevices.length > 1 && (
                  <select
                    value={selectedVideoId}
                    onChange={(e) => {
                      setSelectedVideoId(e.target.value);
                      window.setTimeout(() => {
                        void startHostMediaCapture(activeLive, sourceKind);
                      }, 40);
                    }}
                    className="rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-2.5 py-1.5 text-[11px] font-semibold"
                  >
                    {videoDevices.map((dev, idx) => (
                      <option key={dev.deviceId} value={dev.deviceId}>
                        {dev.label || `Câmera ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                )}

                {sourceKind === "themed_screen" && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = !includeFacePiP;
                      setIncludeFacePiP(next);
                      void startHostMediaCapture(activeLive, "themed_screen", next);
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold ${
                      includeFacePiP ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]" : "border-[#dbe6f5] bg-[#f8fafc]"
                    }`}
                  >
                    <UserSquare2 className="h-3.5 w-3.5" />
                    {includeFacePiP ? "Meu Rosto (PiP) Ativo" : "Incluir Meu Rosto (PiP)"}
                  </button>
                )}

                {hasRecordedVideo && (
                  <button
                    type="button"
                    onClick={handleDownloadRecording}
                    className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-700"
                  >
                    <Download className="h-3.5 w-3.5" /> Baixar Gravação (.webm)
                  </button>
                )}
              </div>

              {cameraError && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
                  <span>{cameraError}</span>
                  <button
                    type="button"
                    onClick={() => void startHostMediaCapture(activeLive, "camera")}
                    className="cursor-pointer rounded-lg bg-[#0b3ba8] px-2.5 py-1 font-bold text-white"
                  >
                    Tentar Câmera Novamente
                  </button>
                </div>
              )}

              {sourceKind === "themed_screen" && (
                <div className="grid gap-2 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-3 sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <input
                      type="text"
                      value={themeTopic}
                      onChange={(e) => setThemeTopic(e.target.value)}
                      placeholder="Assunto/Tema exibido na tela..."
                      className="w-full rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-[11px] font-semibold"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <select
                      value={themeStyleId}
                      onChange={(e) => setThemeStyleId(e.target.value as LiveThemeStyleId)}
                      className="w-full rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-[11px] font-bold"
                    >
                      {LIVE_THEME_STYLES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <input
                      type="text"
                      value={themeTicker}
                      onChange={(e) => setThemeTicker(e.target.value)}
                      placeholder="Texto do rodapé (ticker)..."
                      className="w-full rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-[11px]"
                    />
                  </div>
                  <div className="flex gap-1 sm:col-span-2">
                    <button
                      type="button"
                      disabled={generatingThemeAi}
                      onClick={() => void handleGenerateAiThemeScreen()}
                      title="Gerar arte de fundo com IA baseada no tema da Live"
                      className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#0b3ba8] px-2 py-1.5 text-[11px] font-extrabold text-white disabled:opacity-60"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {generatingThemeAi ? "..." : "Fundo IA"}
                    </button>
                    <input
                      ref={themeBgInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleUploadThemeBackground(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => themeBgInputRef.current?.click()}
                      title="Enviar imagem para o fundo da tela"
                      className="cursor-pointer rounded-xl border border-[#dbe6f5] bg-white px-2 py-1.5 text-[#0b3ba8] hover:bg-[#dfeefd]"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid lg:grid-cols-12">
            {/* Vídeo Live ou Replay — Câmera ampliada e modo palco */}
            <div className={`relative bg-[#081120] ${expandedCamera ? "lg:col-span-12" : "lg:col-span-9"}`}>
              {activeLive.status === "ended" && activeLive.recordingUrl ? (
                <video src={activeLive.recordingUrl} controls className="min-h-[380px] max-h-[78vh] w-full object-contain sm:min-h-[500px] lg:min-h-[600px]" />
              ) : isHost ? (
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`min-h-[380px] max-h-[78vh] w-full object-cover sm:min-h-[520px] lg:min-h-[620px] ${
                    sourceKind === "camera" && mirrorCamera ? "scale-x-[-1]" : ""
                  }`}
                />
              ) : (
                <video ref={remoteVideoRef} autoPlay playsInline controls className="min-h-[380px] max-h-[78vh] w-full object-cover sm:min-h-[520px] lg:min-h-[620px]" />
              )}
              <button
                type="button"
                onClick={() => setExpandedCamera((v) => !v)}
                title={expandedCamera ? "Mostrar chat lateral" : "Ampliar câmera"}
                className="absolute right-3 top-3 z-10 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/25 bg-[#081120]/75 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-xs hover:bg-[#0b3ba8]"
              >
                {expandedCamera ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                {expandedCamera ? "Mostrar Chat" : "Ampliar Câmera"}
              </button>
              {connectingStream && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-xs font-bold text-white">
                  Preparando câmera / tela temática ao vivo...
                </div>
              )}
              {isHost && activeLive.status === "live" && (
                <div className="bg-[#060b16]/90 px-4 py-1.5">
                  <SmartAudioWaves
                    stream={localStreamRef.current}
                    active={!micMuted && activeLive.status === "live"}
                    height={26}
                    barCount={36}
                    variant="dark"
                  />
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#081120]/90 px-4 py-2 text-white">
                <span className="text-[11px] text-sky-200">
                  {activeLive.status === "live"
                    ? "Transmissão ao vivo WebRTC em tempo real"
                    : activeLive.status === "scheduled"
                    ? "Sala agendada — aguardando o host iniciar"
                    : "Replay salvo"}
                </span>
                <div className="flex items-center gap-1.5">
                  {["🔥", "💙", "👏", "🚀"].map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => void handleSendReaction(em)}
                      className="cursor-pointer rounded-lg bg-white/10 px-2 py-1 text-xs hover:bg-white/25"
                    >
                      {em} {reactionCounts[em] || 0}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Chat ao vivo */}
            <div className={`flex flex-col justify-between border-t border-[#e4ebf5] p-4 ${expandedCamera ? "lg:col-span-12" : "lg:col-span-3 lg:border-l lg:border-t-0"}`}>
              <div className="max-h-[460px] flex-1 space-y-2 overflow-y-auto pr-1">
                {liveMessages.map((m) => (
                  <div key={m.id} className="group flex items-start justify-between gap-2 text-xs leading-relaxed">
                    <div>
                      <span className="mr-1.5 font-extrabold text-[#0b3ba8]">@{m.senderHandle}</span>
                      <span>{m.text}</span>
                    </div>
                    {canManageRoom && m.senderId !== activeLive.hostId && (
                      <div className="flex shrink-0 items-center gap-1 opacity-75 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => void handleModerateChatUser(m.senderId, "mute", m.senderHandle)}
                          title="Silenciar no chat"
                          className="cursor-pointer rounded p-1 text-amber-600 hover:bg-amber-50"
                        >
                          <MicOff className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleModerateChatUser(m.senderId, "ban", m.senderHandle)}
                          title="Banir da Live"
                          className="cursor-pointer rounded p-1 text-rose-600 hover:bg-rose-50"
                        >
                          <Ban className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleModerateChatUser(m.senderId, "mod", m.senderHandle)}
                          title="Tornar Moderador"
                          className="cursor-pointer rounded p-1 text-[#0b3ba8] hover:bg-[#dfeefd]"
                        >
                          <Shield className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {liveMessages.length === 0 && (
                  <p className="py-6 text-center text-xs text-[#64748b]">
                    Chat ao vivo aberto. Mande sua mensagem!
                  </p>
                )}
              </div>
              {activeLive.status === "live" && (
                <form onSubmit={handleSendChat} className="mt-3 flex gap-1.5">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Comentar ao vivo..."
                    className="flex-1 rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs text-[#081120]"
                  />
                  <button
                    type="submit"
                    className="cursor-pointer rounded-xl bg-[#0b3ba8] px-3 py-2 text-white"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className={`rounded-3xl border p-5 shadow-xs ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[#0b3ba8]">
              Câmera Facial Gratuita · Tela Criada pelo Tema · Salas Públicas & Privadas
            </p>
            <h2 className="font-display text-xl font-extrabold">DIGITAL LIVE</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!canAct) {
                onPromptSignIn();
                return;
              }
              setCameraError("");
              setCreateOpen(true);
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[#0b3ba8] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#092f87]"
          >
            <Radio className="h-4 w-4" /> Criar / Transmitir Live
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {lives.map((l) => {
          const isHost = Boolean(activeActorId && l.hostId === activeActorId);
          const isPrivate = l.visibility === "private";
          return (
            <div key={l.id} className={`flex flex-col justify-between rounded-3xl border p-5 shadow-xs ${cardSurface}`}>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded-lg px-2.5 py-0.5 font-mono-tech text-[10px] font-extrabold uppercase ${
                        l.status === "live"
                          ? "bg-rose-600 text-white"
                          : l.status === "scheduled"
                          ? "bg-[#dfeefd] text-[#0b3ba8]"
                          : "bg-[#f1f5f9] text-[#475569]"
                      }`}
                    >
                      {l.status === "live" ? "AO VIVO" : l.status === "scheduled" ? "AGENDADA" : "ENCERRADA"}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-mono-tech text-[10px] font-bold ${
                        isPrivate ? "bg-[#081120] text-sky-300" : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {isPrivate ? <Lock className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
                      {isPrivate ? "Privada" : "Pública"}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-[#64748b]">{l.category}</span>
                </div>
                <h3 className="mt-2 font-display text-base font-extrabold">{l.title}</h3>
                <p className="mt-0.5 text-xs text-[#52627a]">Host: @{l.hostHandle}</p>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#e4ebf5] pt-3">
                <span className="flex items-center gap-1 text-xs font-bold text-[#64748b]">
                  <Eye className="h-3.5 w-3.5 text-[#0b3ba8]" />
                  {l.status === "live"
                    ? `${l.viewerIds.length} assistindo`
                    : l.recordingUrl
                    ? "Replay disponível"
                    : l.status === "scheduled"
                    ? "Agendada"
                    : "Sem gravação"}
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(!isPrivate || isHost || isCreator) && (
                    <button
                      type="button"
                      onClick={() => void handleCopyShareLink(l)}
                      title="Copiar link para compartilhar"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#dbe6f5] px-2.5 py-1.5 text-[11px] font-bold text-[#0b3ba8] hover:bg-[#f4f8fd]"
                    >
                      {copiedLiveLinkId === l.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      Link
                    </button>
                  )}

                  {(isHost || isCreator) && l.status === "scheduled" && (
                    <button
                      type="button"
                      onClick={() => void handleStartScheduledLive(l)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-extrabold text-white"
                    >
                      <Play className="h-3.5 w-3.5" /> Iniciar Agora
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void enterLiveRoom(l, isHost, sourceKind)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#0b3ba8] px-3.5 py-1.5 text-xs font-extrabold text-white"
                  >
                    <Video className="h-3.5 w-3.5" />
                    {l.status === "live" ? "Entrar" : "Abrir Sala"}
                  </button>

                  {(isHost || isCreator) && l.status !== "live" && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteLive(l.id)}
                      title="Excluir registro da Live"
                      className="cursor-pointer rounded-xl border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        {lives.length === 0 && (
          <div className={`col-span-full rounded-3xl border p-8 text-center text-xs text-[#64748b] ${cardSurface}`}>
            Nenhuma transmissão iniciada ainda. Clique em &ldquo;Criar / Transmitir Live&rdquo; para gravar com sua câmera ou criar uma tela automática para o tema da sua Live!
          </div>
        )}
      </div>

      {/* Modal Código de Convite para Live Privada */}
      {pendingPrivateLive && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void enterLiveRoom(pendingPrivateLive, false, sourceKind, inviteCodeInput.trim());
            }}
            className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-5 text-[#081120] shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#0b3ba8]" />
                <h3 className="font-display text-base font-extrabold">Sala Privada de Live</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPendingPrivateLive(null);
                  setInviteError("");
                }}
                className="cursor-pointer rounded-lg p-1 text-[#52627a]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[#52627a]">
              A transmissão <strong>{pendingPrivateLive.title}</strong> é privada. Digite o código de convite (ou abra pelo link recebido).
            </p>
            <input
              type="text"
              required
              value={inviteCodeInput}
              onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
              placeholder="Ex.: LV-A1B2C3"
              className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3.5 py-2.5 font-mono-tech text-xs font-bold uppercase"
            />
            {inviteError && <p className="text-xs font-bold text-rose-600">{inviteError}</p>}
            <button
              type="submit"
              className="w-full cursor-pointer rounded-2xl bg-[#0b3ba8] py-2.5 text-xs font-extrabold text-white"
            >
              Entrar na Sala Privada
            </button>
          </form>
        </div>
      )}

      {/* Modal Criar / Agendar Live (Câmera Facial, Tela pelo Tema ou Compartilhar Tela) */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleCreateLive} className="max-h-[94vh] w-full max-w-4xl space-y-4 overflow-y-auto rounded-3xl bg-white p-5 sm:p-6 text-[#081120] shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold">Estúdio Digital Live</h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="cursor-pointer rounded-lg p-1 text-[#52627a]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-12">
              <input
                type="text"
                required
                value={liveTitle}
                onChange={(e) => setLiveTitle(e.target.value)}
                placeholder="Título / Tema principal da Live..."
                className="rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3.5 py-2.5 text-xs font-semibold sm:col-span-8"
              />
              <select
                value={liveCategory}
                onChange={(e) => setLiveCategory(e.target.value)}
                className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-bold sm:col-span-4"
              >
                <option value="Tecnologia">Tecnologia</option>
                <option value="IA & Prompts">IA & Prompts</option>
                <option value="Design">Design</option>
                <option value="Música">Música</option>
                <option value="Negócios">Negócios</option>
                <option value="Educação">Educação</option>
                <option value="Podcast">Podcast</option>
                <option value="Games">Games</option>
              </select>
            </div>

            <div className="grid gap-2 sm:grid-cols-12">
              <textarea
                value={liveDescription}
                onChange={(e) => setLiveDescription(e.target.value)}
                rows={2}
                placeholder="Descrição da transmissão (assunto, pauta, convidados)..."
                className="rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3.5 py-2 text-xs sm:col-span-8"
              />
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#93c5fd] bg-[#f4f8fd] px-3 py-2 text-center text-[11px] font-bold text-[#0b3ba8] sm:col-span-4">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === "string") setLiveCoverUrl(reader.result);
                    };
                    reader.readAsDataURL(file);
                  }}
                />
                {liveCoverUrl ? "Capa adicionada ✓" : "Capa da Live (opcional)"}
              </label>
            </div>

            {/* Privacidade da Sala: Pública ou Privada */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setLiveVisibility("public")}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-extrabold ${
                  liveVisibility === "public"
                    ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                    : "border-[#dbe6f5] text-[#52627a]"
                }`}
              >
                <Globe className="h-3.5 w-3.5" /> Sala Pública
              </button>
              <button
                type="button"
                onClick={() => setLiveVisibility("private")}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-extrabold ${
                  liveVisibility === "private"
                    ? "border-[#0b3ba8] bg-[#081120] text-white"
                    : "border-[#dbe6f5] text-[#52627a]"
                }`}
              >
                <Lock className="h-3.5 w-3.5" /> Sala Privada (Link)
              </button>
            </div>

            {/* 3 Modos de Transmissão: Câmera Facial / Tela pelo Tema / Compartilhar Tela */}
            <div>
              <p className="mb-1.5 font-mono-tech text-[10px] font-bold uppercase text-[#0b3ba8]">
                Como deseja transmitir?
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setSourceKind("camera")}
                  className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-extrabold ${
                    sourceKind === "camera"
                      ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                      : "border-[#dbe6f5] text-[#52627a]"
                  }`}
                >
                  <Camera className="h-4 w-4" />
                  Câmera (Meu Rosto)
                </button>
                <button
                  type="button"
                  onClick={() => setSourceKind("themed_screen")}
                  className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-extrabold ${
                    sourceKind === "themed_screen"
                      ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                      : "border-[#dbe6f5] text-[#52627a]"
                  }`}
                >
                  <Palette className="h-4 w-4" />
                  Tela pelo Tema
                </button>
                <button
                  type="button"
                  onClick={() => setSourceKind("screen")}
                  className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-extrabold ${
                    sourceKind === "screen"
                      ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                      : "border-[#dbe6f5] text-[#52627a]"
                  }`}
                >
                  <Monitor className="h-4 w-4" />
                  Tela do Aparelho
                </button>
              </div>
            </div>

            {/* Painel da API Gratuita de Câmera Facial */}
            {sourceKind === "camera" && (
              <div className="space-y-2.5 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-extrabold text-[#081120]">
                      Câmera & Microfone (API WebRTC Gratuita)
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        cameraPermissionState === "granted"
                          ? "bg-emerald-100 text-emerald-700"
                          : cameraPermissionState === "denied"
                          ? "bg-rose-100 text-rose-700"
                          : cameraPermissionState === "unavailable"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-sky-100 text-[#0b3ba8]"
                      }`}
                    >
                      {cameraPermissionState === "granted"
                        ? "Permissão liberada"
                        : cameraPermissionState === "denied"
                        ? "Bloqueada"
                        : cameraPermissionState === "unavailable"
                        ? "Indisponível"
                        : "Aguardando permissão"}
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMirrorCamera((v) => !v)}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold ${
                        mirrorCamera ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]" : "border-[#dbe6f5] bg-white"
                      }`}
                    >
                      <FlipHorizontal2 className="h-3 w-3" /> Espelhar
                    </button>
                    <button
                      type="button"
                      onClick={() => void startModalCameraPreview()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0b3ba8] px-2.5 py-1 text-[10px] font-extrabold text-white"
                    >
                      <Camera className="h-3 w-3" /> {modalCameraActive ? "Atualizar Câmera" : "Ativar e Testar Câmera"}
                    </button>
                  </div>
                </div>

                {modalCameraActive ? (
                  <div className="relative overflow-hidden rounded-2xl bg-[#081120] shadow-lg">
                    <video
                      ref={modalCameraVideoRef}
                      autoPlay
                      muted
                      playsInline
                      className={`min-h-[340px] max-h-[62vh] w-full object-cover sm:min-h-[440px] ${mirrorCamera ? "scale-x-[-1]" : ""}`}
                    />
                    <span className="absolute left-3 top-3 rounded-lg bg-[#0b3ba8]/95 px-2.5 py-1 font-mono-tech text-[10px] font-bold text-white shadow">
                      CÂMERA PRONTA · PRÉ-VISUALIZAÇÃO AMPLIADA
                    </span>
                    <div className="bg-[#060b16]/90 px-4 py-1.5">
                      <SmartAudioWaves
                        stream={modalPreviewStreamRef.current}
                        active={modalCameraActive}
                        height={28}
                        barCount={36}
                        variant="dark"
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-[#52627a]">
                    Clique em <strong>Testar Câmera</strong> para ver seu rosto antes de entrar ao vivo ou clique direto em <strong>Entrar Ao Vivo Agora</strong> para gravar e transmitir.
                  </p>
                )}

                {videoDevices.length > 0 && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <select
                      value={selectedVideoId}
                      onChange={(e) => setSelectedVideoId(e.target.value)}
                      className="rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-[11px] font-semibold"
                    >
                      {videoDevices.map((dev, idx) => (
                        <option key={dev.deviceId} value={dev.deviceId}>
                          {dev.label || `Câmera ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                    {audioDevices.length > 0 && (
                      <select
                        value={selectedAudioId}
                        onChange={(e) => setSelectedAudioId(e.target.value)}
                        className="rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-[11px] font-semibold"
                      >
                        {audioDevices.map((dev, idx) => (
                          <option key={dev.deviceId} value={dev.deviceId}>
                            {dev.label || `Microfone ${idx + 1}`}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                {cameraError && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
                    {cameraError}
                  </p>
                )}
              </div>
            )}

            {/* Painel Criador de Tela Baseada no Tema da Live */}
            {sourceKind === "themed_screen" && (
              <div className="space-y-2.5 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#081120]">
                    Criar Tela Baseada no Tema
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={generatingThemeAi}
                      onClick={() => void handleGenerateAiThemeScreen()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0b3ba8] px-2.5 py-1 text-[10px] font-extrabold text-white disabled:opacity-60"
                    >
                      <Sparkles className="h-3 w-3" />
                      {generatingThemeAi ? "Gerando..." : "Gerar Fundo IA pelo Tema"}
                    </button>
                    <input
                      ref={themeBgInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleUploadThemeBackground(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => themeBgInputRef.current?.click()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1 text-[10px] font-bold text-[#0b3ba8]"
                    >
                      <ImagePlus className="h-3 w-3" /> Imagem
                    </button>
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-[#dbe6f5] bg-[#081120]">
                  <canvas
                    ref={modalThemeCanvasRef}
                    width={640}
                    height={360}
                    className="min-h-[300px] max-h-[56vh] w-full object-cover sm:min-h-[400px]"
                  />
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={themeTopic}
                    onChange={(e) => setThemeTopic(e.target.value)}
                    placeholder="Subtítulo / Tema detalhado da tela..."
                    className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-1.5 text-[11px] font-semibold"
                  />
                  <select
                    value={themeStyleId}
                    onChange={(e) => setThemeStyleId(e.target.value as LiveThemeStyleId)}
                    className="rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-[11px] font-bold"
                  >
                    {LIVE_THEME_STYLES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="text"
                  value={themeTicker}
                  onChange={(e) => setThemeTicker(e.target.value)}
                  placeholder="Texto do rodapé da Live (opcional)..."
                  className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-1.5 text-[11px]"
                />

                <label className="flex cursor-pointer items-center gap-2 text-[11px] font-bold text-[#334155]">
                  <input
                    type="checkbox"
                    checked={includeFacePiP}
                    onChange={(e) => setIncludeFacePiP(e.target.checked)}
                    className="h-4 w-4 accent-[#0b3ba8]"
                  />
                  Mostrar e gravar meu rosto no canto da tela (Câmera PiP)
                </label>
              </div>
            )}

            <div>
              <label className="text-[11px] font-bold text-[#52627a]">
                Agendar para depois (opcional — deixe em branco para iniciar agora):
              </label>
              <input
                type="datetime-local"
                value={liveSchedule}
                onChange={(e) => setLiveSchedule(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs"
              />
            </div>

            <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-[#dbe6f5] bg-[#f4f8fd] p-3 text-[11px] text-[#334155]">
              <input
                type="checkbox"
                checked={liveRecordingConsent}
                onChange={(e) => setLiveRecordingConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#0b3ba8]"
              />
              <span>
                Autorizo explicitamente a gravação e salvamento do replay desta transmissão ao encerrar. Se desmarcado, nenhum vídeo será armazenado.
              </span>
            </label>

            <button
              type="submit"
              disabled={creatingLive}
              className="w-full cursor-pointer rounded-2xl bg-[#0b3ba8] py-3 text-xs font-extrabold text-white disabled:opacity-60"
            >
              {creatingLive
                ? "Abrindo sala..."
                : liveSchedule
                ? "Agendar Transmissão"
                : liveVisibility === "private"
                ? "Criar Sala Privada Ao Vivo"
                : "Entrar Ao Vivo Agora"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
