import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCode,
  FileText,
  Film,
  Loader2,
  Music2,
  Pause,
  PenLine,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Subtitles,
  Trash2,
  Upload,
  Video,
  Volume2,
  VolumeX,
} from "lucide-react";
import type {
  GenerationProfileId,
  HandoffMediaPayload,
  StudioLanguage,
  VideoAspectRatio,
  VideoCaptionStyle,
  VideoProjectData,
  VideoResolutionId,
  VideoScene,
} from "../types/studio";
import { drawVideoFrame, formatTimecode, generateSrtFromVideo } from "../lib/media";
import { downloadBlob, generateVideoScriptPdfBlob, getSafeFilename } from "../lib/pdf";
import { safeFetchJson } from "../lib/api";
import { findVoicePersona, speakWithPersona, stopAllSpeech } from "../data/voices";
import { VoicePicker } from "./VoicePicker";

interface VideoStudioProps {
  initialData?: VideoProjectData | null;
  onSaved: (video: VideoProjectData) => void;
  onOpenPdf: (blob: Blob, filename: string, title: string) => void;
  onSendToVideoEditor?: (payload: HandoffMediaPayload) => void;
}

const VIDEO_STYLE_CATEGORIES = [
  "Cinematográfico",
  "Publicitários",
  "Institucionais",
  "Comerciais",
  "Realistas",
  "Animados",
  "Em 2D",
  "Em 3D",
  "De Produtos",
  "Para Empresas",
  "Religiosos e Gospel",
  "Musicais",
  "Para YouTube",
  "Para Shorts",
  "Para TikTok",
  "Para Instagram",
  "Educativos",
  "Apresentação",
  "Storytelling",
  "Com Personagens",
  "Com Narração",
  "Imagens em Movimento",
  "Efeitos Especiais",
];

const SOUNDTRACK_MOODS = [
  "Cinematográfica Épica",
  "Energética & Moderna",
  "Suave & Corporativa",
  "Adoração & Inspiradora",
  "Storytelling Emocional",
  "Minimalista Tech",
  "Sem trilha de fundo",
];

const DURATION_PRESETS = [
  { label: "30s", seconds: 30 },
  { label: "1 min", seconds: 60 },
  { label: "5 min", seconds: 300 },
  { label: "15 min", seconds: 900 },
  { label: "30 min", seconds: 1800 },
  { label: "1 hora", seconds: 3600 },
  { label: "2 horas", seconds: 7200 },
  { label: "3 horas", seconds: 10800 },
  { label: "5 horas", seconds: 18000 },
];

type VideoAiEngine = "veo" | "sora" | "runway" | "kling" | "luma" | "pika";

const VIDEO_AI_HUB: Array<{
  id: VideoAiEngine;
  name: string;
  tag: string;
  url: string;
  tip: string;
}> = [
  {
    id: "veo",
    name: "Google Veo / Flow",
    tag: "Cinema 4K + Áudio",
    url: "https://labs.google/fx/tools/flow",
    tip: "Ideal para cenas realistas com iluminação volumétrica e câmera de cinema.",
  },
  {
    id: "sora",
    name: "OpenAI Sora",
    tag: "Física & Narrativa",
    url: "https://sora.com",
    tip: "Melhor para cenas contínuas ricas em textura e direção cinematográfica.",
  },
  {
    id: "runway",
    name: "Runway Gen-3 / Gen-4",
    tag: "Controle de Câmera",
    url: "https://runwayml.com",
    tip: "Excelente para movimentos de câmera precisos (dolly, crane, tracking).",
  },
  {
    id: "kling",
    name: "Kling AI",
    tag: "Ação Fluida",
    url: "https://klingai.com",
    tip: "Ótimo para movimentos naturais, pessoas em ação e câmera lenta.",
  },
  {
    id: "luma",
    name: "Luma Dream Machine",
    tag: "Keyframes",
    url: "https://lumalabs.ai/dream-machine",
    tip: "Forte para transições contínuas entre quadro inicial e final.",
  },
  {
    id: "pika",
    name: "Pika",
    tag: "Efeitos Rápidos",
    url: "https://pika.art",
    tip: "Perfeito para Reels, TikTok e efeitos visuais dinâmicos.",
  },
];

const ARCHETYPE_LABELS: Record<string, string> = {
  city: "Cidade Neon",
  space: "Espaço / Sci-Fi",
  studio: "Estúdio Tech",
  nature: "Natureza Épica",
  data: "Dados / Futuro",
  stage: "Palco / Spotlight",
  product: "Showcase Produto",
  abstract: "Aurora Abstrata",
};

function getPromptForEngine(scene: VideoScene, engine: VideoAiEngine): string {
  const fromAi = scene.enginePrompts?.[engine];
  if (fromAi) return fromAi;
  const base = `${scene.imagePrompt}. Camera: ${scene.cameraMovement}. Direction: ${scene.visualDirection}.`;
  if (engine === "veo") return `${base} Shot on 35mm cinema lens, volumetric lighting, realistic ambient sound, 4K film grade.`;
  if (engine === "sora") return `${base} Natural physics, rich textures, cohesive narrative atmosphere, photorealistic.`;
  if (engine === "runway") return `Camera movement: ${scene.cameraMovement}. ${base} Smooth cinematic motion, high detail.`;
  if (engine === "kling") return `${base} Fluid natural motion, crisp subject framing, subtle slow motion.`;
  if (engine === "luma") return `Start frame: wide establishing shot. ${base} Smooth dolly transition to hero close-up.`;
  return `${base} High-energy dynamic cut, crisp lighting, stylized punchy visuals.`;
}

export function VideoStudio({ initialData, onSaved, onOpenPdf, onSendToVideoEditor }: VideoStudioProps) {
  const [prompt, setPrompt] = useState("");
  const [durationSeconds, setDurationSeconds] = useState(60);
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>(initialData?.aspectRatio ?? "9:16");
  const [visualStyle, setVisualStyle] = useState(initialData?.visualStyle ?? "Cinematográfico");
  const [resolution, setResolution] = useState<VideoResolutionId>(initialData?.resolution ?? "1080p");
  const [transitionPref, setTransitionPref] = useState<"fade" | "zoom" | "wipe" | "flash">("fade");
  const [soundtrackMood, setSoundtrackMood] = useState(initialData?.soundtrackMood ?? SOUNDTRACK_MOODS[0]);
  const [voiceTone, setVoiceTone] = useState("Inspirador e Profissional");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [platformPreset, setPlatformPreset] = useState("YouTube / Aula");
  const [pacing, setPacing] = useState("Rápido e dinâmico");
  const [language, setLanguage] = useState<StudioLanguage>("pt-BR");
  const [profile, setProfile] = useState<GenerationProfileId>("gemini");
  const [includeHook, setIncludeHook] = useState(true);
  const [includeMidCta, setIncludeMidCta] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [video, setVideo] = useState<VideoProjectData | null>(initialData ?? null);

  // Live editing controls
  const [captionStyle, setCaptionStyle] = useState<VideoCaptionStyle>(initialData?.captionStyle ?? "viral");
  const [letterbox, setLetterbox] = useState(initialData?.letterbox ?? false);
  const [filmGrain, setFilmGrain] = useState(initialData?.filmGrain ?? true);
  const [selectedAi, setSelectedAi] = useState<VideoAiEngine>("veo");
  const [copiedKey, setCopiedKey] = useState("");
  const [editingSceneIdx, setEditingSceneIdx] = useState<number | null>(null);

  // Per-scene uploaded real photos/videos
  const mediaElementsRef = useRef<Map<number, HTMLImageElement | HTMLVideoElement>>(new Map());
  const mediaUrlsRef = useRef<Map<number, string>>(new Map());
  const [attachedScenes, setAttachedScenes] = useState<Record<number, "image" | "video">>({});
  const [mediaRevision, setMediaRevision] = useState(0);

  // Playback state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [speechEnabled, setSpeechEnabled] = useState(false);
  const [voicePersonaId, setVoicePersonaId] = useState("m-adulta");
  const [voiceRate, setVoiceRate] = useState(0.98);
  const [voicePitch, setVoicePitch] = useState(0.95);
  const [voiceAccent, setVoiceAccent] = useState("neutro");
  const [voiceEmotion, setVoiceEmotion] = useState("natural");
  const [customVoiceUrl, setCustomVoiceUrl] = useState("");
  const [browserVoiceUri, setBrowserVoiceUri] = useState("");
  const [enhancing, setEnhancing] = useState(false);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const lastSpokenIndexRef = useRef<number>(-1);
  const bgmRef = useRef<{ ctx: AudioContext; stop: () => void } | null>(null);

  // WebM Export state
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState("");

  const activeScene = useMemo(() => {
    if (!video || video.scenes.length === 0) return null;
    const found = video.scenes.find(
      (s) => currentTimeSec >= s.startTimeSec && currentTimeSec < s.endTimeSec
    );
    return found ?? video.scenes[video.scenes.length - 1];
  }, [video, currentTimeSec]);

  const canvasDims = useMemo(() => {
    if (video?.aspectRatio === "9:16") return { w: 540, h: 960 };
    if (video?.aspectRatio === "4:5") return { w: 640, h: 800 };
    if (video?.aspectRatio === "1:1") return { w: 720, h: 720 };
    if (video?.aspectRatio === "21:9") return { w: 1050, h: 450 };
    return { w: 960, h: 540 };
  }, [video?.aspectRatio]);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      mediaUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      bgmRef.current?.stop();
      stopAllSpeech();
    };
  }, []);

  // Draw frame whenever time, media, or style changes
  useEffect(() => {
    if (!video || !activeScene || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;
    const sceneLen = Math.max(1, activeScene.endTimeSec - activeScene.startTimeSec);
    const sceneProgress = Math.min(1, Math.max(0, (currentTimeSec - activeScene.startTimeSec) / sceneLen));
    const customMedia = mediaElementsRef.current.get(activeScene.index) ?? null;
    drawVideoFrame(ctx, canvasDims.w, canvasDims.h, video, activeScene, sceneProgress, currentTimeSec, {
      captionStyle,
      letterbox,
      filmGrain,
      customMedia,
    });
  }, [video, activeScene, currentTimeSec, canvasDims, captionStyle, letterbox, filmGrain, mediaRevision]);

  // Sync uploaded video clip play/pause with timeline
  useEffect(() => {
    mediaElementsRef.current.forEach((el, sceneIdx) => {
      if (el instanceof HTMLVideoElement) {
        if (isPlaying && activeScene?.index === sceneIdx) {
          el.play().catch(() => {});
        } else {
          el.pause();
        }
      }
    });
  }, [isPlaying, activeScene?.index]);

  // Subtle ambient cinematic soundtrack during playback
  useEffect(() => {
    if (isPlaying && musicEnabled && video) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = 0.08;
      master.connect(ctx.destination);
      const freqs = [110, 164.81, 220, 261.63];
      const oscs = freqs.map((f, idx) => {
        const o = ctx.createOscillator();
        const filt = ctx.createBiquadFilter();
        o.type = idx % 2 === 0 ? "triangle" : "sine";
        o.frequency.value = f;
        filt.type = "lowpass";
        filt.frequency.value = 620;
        o.connect(filt);
        filt.connect(master);
        o.start();
        return o;
      });
      const stop = () => {
        oscs.forEach((o) => {
          try {
            o.stop();
          } catch {
            // ignore
          }
        });
        ctx.close().catch(() => {});
      };
      bgmRef.current = { ctx, stop };
      return () => {
        stop();
        bgmRef.current = null;
      };
    }
    bgmRef.current?.stop();
    bgmRef.current = null;
  }, [isPlaying, musicEnabled, video]);

  // Playback loop
  useEffect(() => {
    if (!isPlaying || !video) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setCurrentTimeSec((prev) => {
        const next = prev + dt;
        if (next >= video.totalDurationSeconds) {
          setIsPlaying(false);
          return video.totalDurationSeconds;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, video]);

  // Optional live narration synced with active scene using chosen voice persona
  useEffect(() => {
    if (!isPlaying || !speechEnabled || !activeScene) {
      return;
    }
    if (lastSpokenIndexRef.current !== activeScene.index) {
      lastSpokenIndexRef.current = activeScene.index;
      void speakWithPersona({
        text: activeScene.narration,
        persona: findVoicePersona(voicePersonaId),
        language,
        accent: voiceAccent,
        emotion: voiceEmotion,
        rateOverride: voiceRate,
        pitchOverride: voicePitch,
        explicitVoiceUri: browserVoiceUri || undefined,
      });
    }
  }, [isPlaying, speechEnabled, activeScene, language, voicePersonaId, voiceRate, voicePitch, voiceAccent, voiceEmotion, browserVoiceUri]);

  useEffect(() => {
    if (!isPlaying) {
      stopAllSpeech();
    }
  }, [isPlaying]);

  const handleAttachMedia = (sceneIndex: number, file: File) => {
    const prevUrl = mediaUrlsRef.current.get(sceneIndex);
    if (prevUrl) URL.revokeObjectURL(prevUrl);
    const url = URL.createObjectURL(file);
    mediaUrlsRef.current.set(sceneIndex, url);

    if (file.type.startsWith("video/")) {
      const vid = document.createElement("video");
      vid.src = url;
      vid.muted = true;
      vid.loop = true;
      vid.playsInline = true;
      vid.onloadeddata = () => {
        mediaElementsRef.current.set(sceneIndex, vid);
        setAttachedScenes((prev) => ({ ...prev, [sceneIndex]: "video" }));
        setMediaRevision((r) => r + 1);
      };
    } else {
      const img = new Image();
      img.onload = () => {
        mediaElementsRef.current.set(sceneIndex, img);
        setAttachedScenes((prev) => ({ ...prev, [sceneIndex]: "image" }));
        setMediaRevision((r) => r + 1);
      };
      img.src = url;
    }
  };

  const handleRemoveMedia = (sceneIndex: number) => {
    const prevUrl = mediaUrlsRef.current.get(sceneIndex);
    if (prevUrl) URL.revokeObjectURL(prevUrl);
    mediaUrlsRef.current.delete(sceneIndex);
    mediaElementsRef.current.delete(sceneIndex);
    setAttachedScenes((prev) => {
      const next = { ...prev };
      delete next[sceneIndex];
      return next;
    });
    setMediaRevision((r) => r + 1);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) {
      setError("Descreva o tema ou roteiro do vídeo.");
      return;
    }
    setLoading(true);
    setError("");
    setIsPlaying(false);
    setCurrentTimeSec(0);
    lastSpokenIndexRef.current = -1;
    mediaUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    mediaUrlsRef.current.clear();
    mediaElementsRef.current.clear();
    setAttachedScenes({});

    try {
      const data = await safeFetchJson<Omit<VideoProjectData, "id">>("/api/ai/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        timeoutMs: 120000,
        body: JSON.stringify({
          prompt: prompt.trim(),
          durationSeconds,
          aspectRatio,
          visualStyle,
          videoCategory: visualStyle,
          resolution,
          transitionStylePref: transitionPref,
          soundtrackMood,
          voiceTone,
          platformPreset,
          pacing,
          language,
          profile,
          includeHook,
          includeMidCta,
        }),
      });
      const project: VideoProjectData = {
        ...data,
        id: `video-${Date.now()}`,
        videoCategory: visualStyle,
        resolution,
        soundtrackMood,
        voiceAccent,
        voiceEmotion,
        captionStyle,
        letterbox,
        filmGrain,
      };
      setVideo(project);
      onSaved(project);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao conectar com a IA.");
    } finally {
      setLoading(false);
    }
  };

  const handleExportWebM = async () => {
    if (!video || !canvasRef.current || exporting) return;
    if (typeof MediaRecorder === "undefined") {
      setExportError("Seu navegador não suporta gravação direta em WebM.");
      return;
    }
    setIsPlaying(false);
    setExportError("");
    setExporting(true);
    setExportProgress(0);

    try {
      const offscreen = document.createElement("canvas");
      offscreen.width = canvasDims.w;
      offscreen.height = canvasDims.h;
      const ctx = offscreen.getContext("2d");
      if (!ctx) throw new Error("Canvas indisponível.");

      const stream = offscreen.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const isLongForm = video.totalDurationSeconds > 30;
      const renderSeconds = isLongForm ? Math.min(40, Math.max(14, video.scenes.length * 3)) : video.totalDurationSeconds;
      const fps = 24;
      const totalFrames = Math.max(24, Math.floor(renderSeconds * fps));

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      });

      recorder.start();
      for (let frame = 0; frame < totalFrames; frame++) {
        const ratio = frame / totalFrames;
        const mappedTime = ratio * video.totalDurationSeconds;
        const scene =
          video.scenes.find((s) => mappedTime >= s.startTimeSec && mappedTime < s.endTimeSec) ??
          video.scenes[video.scenes.length - 1];
        const sceneLen = Math.max(1, scene.endTimeSec - scene.startTimeSec);
        const sceneProg = Math.min(1, Math.max(0, (mappedTime - scene.startTimeSec) / sceneLen));
        const customMedia = mediaElementsRef.current.get(scene.index) ?? null;
        drawVideoFrame(ctx, offscreen.width, offscreen.height, video, scene, sceneProg, mappedTime, {
          captionStyle,
          letterbox,
          filmGrain,
          customMedia,
        });
        setExportProgress(Math.round(ratio * 100));
        await new Promise((r) => window.setTimeout(r, 1000 / fps));
      }
      recorder.stop();
      const blob = await done;
      downloadBlob(blob, getSafeFilename(video.title, "webm"));
      setExportProgress(100);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Erro ao exportar vídeo WebM.");
    } finally {
      setExporting(false);
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(""), 1600);
    } catch {
      // ignore
    }
  };

  const handleDownloadPromptsTxt = () => {
    if (!video) return;
    const lines = [
      `${video.title} — Pacote de Prompts para IAs de Vídeo`,
      `Formato: ${video.aspectRatio} · Duração: ${formatTimecode(video.totalDurationSeconds)} · Estilo: ${video.visualStyle}`,
      "",
      `Thumbnail Prompt: ${video.thumbnailPrompt}`,
      "",
      ...video.scenes.flatMap((sc) => [
        `==================================================`,
        `CENA ${String(sc.index).padStart(2, "0")} — ${sc.actTitle} (${formatTimecode(sc.startTimeSec)}–${formatTimecode(sc.endTimeSec)})`,
        `Narração: ${sc.narration}`,
        `Texto na tela: ${sc.onScreenText}`,
        `[Veo / Flow]: ${getPromptForEngine(sc, "veo")}`,
        `[Sora]: ${getPromptForEngine(sc, "sora")}`,
        `[Runway]: ${getPromptForEngine(sc, "runway")}`,
        `[Kling]: ${getPromptForEngine(sc, "kling")}`,
        `[Luma]: ${getPromptForEngine(sc, "luma")}`,
        `[Pika]: ${getPromptForEngine(sc, "pika")}`,
        "",
      ]),
    ];
    downloadBlob(
      new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }),
      getSafeFilename(`${video.title}-prompts-video`, "txt")
    );
  };

  const retimeScenes = (scenes: VideoScene[], totalSec: number): VideoScene[] => {
    const count = Math.max(1, scenes.length);
    const baseLen = totalSec / count;
    return scenes.map((sc, idx) => {
      const startTimeSec = Math.round(idx * baseLen);
      const endTimeSec = idx === count - 1 ? totalSec : Math.round((idx + 1) * baseLen);
      return {
        ...sc,
        index: idx + 1,
        startTimeSec,
        endTimeSec: Math.max(startTimeSec + 1, endTimeSec),
      };
    });
  };

  const updateScenes = (nextScenes: VideoScene[]) => {
    if (!video) return;
    const timed = retimeScenes(nextScenes, video.totalDurationSeconds);
    const updated: VideoProjectData = { ...video, scenes: timed };
    setVideo(updated);
    onSaved(updated);
  };

  const handleUpdateSceneField = (idx: number, patch: Partial<VideoScene>) => {
    if (!video) return;
    const next = video.scenes.map((sc) => (sc.index === idx ? { ...sc, ...patch } : sc));
    const updated: VideoProjectData = { ...video, scenes: next };
    setVideo(updated);
  };

  const handleAddScene = () => {
    if (!video) return;
    const last = video.scenes[video.scenes.length - 1];
    const newScene: VideoScene = {
      index: video.scenes.length + 1,
      actTitle: `Nova Cena ${video.scenes.length + 1}`,
      startTimeSec: video.totalDurationSeconds,
      endTimeSec: video.totalDurationSeconds + 10,
      narration: "Descreva aqui a narração desta nova cena.",
      onScreenText: "Destaque da cena",
      visualDirection: last?.visualDirection || "Enquadramento cinematográfico amplo.",
      cameraMovement: "Dolly in suave",
      visualArchetype: last?.visualArchetype || "studio",
      transitionStyle: "fade",
      imagePrompt: last?.imagePrompt || "Cinematic scene, volumetric lighting, 4K.",
      accentHex: "#2563EB",
    };
    updateScenes([...video.scenes, newScene]);
    setEditingSceneIdx(video.scenes.length + 1);
  };

  const handleDuplicateScene = (scene: VideoScene) => {
    if (!video) return;
    const pos = video.scenes.findIndex((s) => s.index === scene.index);
    const copy: VideoScene = { ...scene, actTitle: `${scene.actTitle} (cópia)` };
    const next = [...video.scenes];
    next.splice(pos + 1, 0, copy);
    updateScenes(next);
  };

  const handleMoveScene = (sceneIdx: number, dir: -1 | 1) => {
    if (!video) return;
    const pos = video.scenes.findIndex((s) => s.index === sceneIdx);
    const target = pos + dir;
    if (pos < 0 || target < 0 || target >= video.scenes.length) return;
    const next = [...video.scenes];
    [next[pos], next[target]] = [next[target], next[pos]];
    updateScenes(next);
  };

  const handleDeleteScene = (sceneIdx: number) => {
    if (!video || video.scenes.length <= 1) return;
    handleRemoveMedia(sceneIdx);
    updateScenes(video.scenes.filter((s) => s.index !== sceneIdx));
    if (editingSceneIdx === sceneIdx) setEditingSceneIdx(null);
  };

  const handleExportVtt = () => {
    if (!video) return;
    const srt = generateSrtFromVideo(video);
    const vtt = `WEBVTT\n\n${srt.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2")}`;
    downloadBlob(new Blob([vtt], { type: "text/vtt;charset=utf-8" }), getSafeFilename(video.title, "vtt"));
  };

  const handleExportMarkdown = () => {
    if (!video) return;
    const md = [
      `# ${video.title}`,
      `> ${video.synopsis}`,
      "",
      `- **Duração:** ${formatTimecode(video.totalDurationSeconds)}`,
      `- **Formato:** ${video.aspectRatio}`,
      `- **Estilo visual:** ${video.visualStyle}`,
      `- **Tom da narração:** ${video.voiceTone}`,
      "",
      `## SEO & Thumbnail`,
      `- **Título SEO:** ${video.seoTitle}`,
      `- **Descrição SEO:** ${video.seoDescription}`,
      `- **Tags:** ${(video.tags || []).join(", ")}`,
      `- **Prompt Thumbnail:** ${video.thumbnailPrompt}`,
      "",
      `## Cenas (${video.scenes.length})`,
      ...video.scenes.flatMap((sc) => [
        "",
        `### Cena ${String(sc.index).padStart(2, "0")} — ${sc.actTitle} (${formatTimecode(sc.startTimeSec)}–${formatTimecode(sc.endTimeSec)})`,
        `**Texto na tela:** ${sc.onScreenText}`,
        "",
        sc.narration,
        "",
        `*Câmera:* ${sc.cameraMovement} · *Direção:* ${sc.visualDirection}`,
      ]),
    ].join("\n");
    downloadBlob(new Blob([md], { type: "text/markdown;charset=utf-8" }), getSafeFilename(video.title, "md"));
  };

  const handleDownloadThumbnailPng = () => {
    if (!video || !canvasRef.current) return;
    canvasRef.current.toBlob((blob) => {
      if (blob) downloadBlob(blob, getSafeFilename(`${video.title}-thumbnail`, "png"));
    }, "image/png");
  };

  const activeAiInfo = VIDEO_AI_HUB.find((h) => h.id === selectedAi) ?? VIDEO_AI_HUB[0];
  const durHours = Math.floor(durationSeconds / 3600);
  const durMins = Math.floor((durationSeconds % 3600) / 60);
  const durSecs = durationSeconds % 60;
  const setDurationHMS = (h: number, m: number, s: number) => {
    const total = Math.max(15, Math.max(0, h) * 3600 + Math.max(0, m) * 60 + Math.max(0, s));
    setDurationSeconds(total);
  };

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleGenerate}
        className="overflow-hidden rounded-3xl border border-[#e4ebf5] bg-white text-[#081120] shadow-xs"
      >
        <div className="px-6 pt-6 pb-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#081120]">
                Criar vídeo com IA
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5b6d87]">
                A IA escreve o roteiro, organiza as cenas em um storyboard e gera seu vídeo — sem limite de tempo.
              </p>
            </div>
            <span className="rounded-full bg-[#dfeefd] px-3 py-1 text-[11px] font-bold text-[#0b3ba8]">
              Sem limite de tempo
            </span>
          </div>
        </div>

        <div className="space-y-5 p-6 pt-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="video-prompt" className="block text-sm font-semibold text-[#081120]">
                Descrição da ideia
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
                      body: JSON.stringify({ text: prompt.trim(), tool: "vídeo cinematográfico", language }),
                    });
                    if (data.enhanced) setPrompt(data.enhanced);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Erro ao aprimorar ideia.");
                  } finally {
                    setEnhancing(false);
                  }
                }}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#0b3ba8] hover:underline disabled:opacity-45"
              >
                {enhancing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                {enhancing ? "Aprimorando..." : "Melhorar ideia"}
              </button>
            </div>
            <textarea
              id="video-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              placeholder="Ex.: vídeo curto para o Instagram anunciando a promoção de sábado da minha pizzaria."
              className="mt-2 w-full rounded-2xl border border-[#dbe6f5] bg-white px-4 py-3.5 text-sm text-[#081120] placeholder:text-[#7c8da6] focus:border-[#0b3ba8] focus:outline-none"
            />
          </div>

          {/* Categoria / Estilo de Vídeo (23+ estilos completos) */}
          <div>
            <p className="text-sm font-semibold text-[#081120]">Categoria e estilo do vídeo</p>
            <div className="mt-2.5 flex max-h-40 flex-wrap gap-2 overflow-y-auto pr-1">
              {VIDEO_STYLE_CATEGORIES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setVisualStyle(st)}
                  className={`cursor-pointer whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    visualStyle === st
                      ? "border-[#0b3ba8] bg-[#0b3ba8] text-white"
                      : "border-[#dbe6f5] bg-white text-[#1e293b] hover:border-[#0b3ba8]/40"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Formato */}
          <div>
            <p className="text-sm font-semibold text-[#081120]">Formato</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {(
                [
                  { value: "9:16", label: "Vertical (9:16)" },
                  { value: "16:9", label: "Horizontal (16:9)" },
                  { value: "1:1", label: "Quadrado (1:1)" },
                  { value: "4:5", label: "Feed Retrato (4:5)" },
                  { value: "21:9", label: "Cinema (21:9)" },
                ] as const
              ).map((fmt) => (
                <button
                  key={fmt.value}
                  type="button"
                  onClick={() => setAspectRatio(fmt.value)}
                  className={`cursor-pointer whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                    aspectRatio === fmt.value
                      ? "border-[#0b3ba8] bg-[#0b3ba8] text-white"
                      : "border-[#dbe6f5] bg-white text-[#1e293b] hover:border-[#0b3ba8]/40"
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Resolução, Transição e Trilha Sonora */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="video-resolution" className="block text-xs font-semibold text-[#081120]">
                Resolução
              </label>
              <select
                id="video-resolution"
                value={resolution}
                onChange={(e) => setResolution(e.target.value as VideoResolutionId)}
                className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
              >
                <option value="720p">HD 720p</option>
                <option value="1080p">Full HD 1080p</option>
                <option value="4k">Ultra HD 4K</option>
              </select>
            </div>
            <div>
              <label htmlFor="video-transition" className="block text-xs font-semibold text-[#081120]">
                Transição padrão entre cenas
              </label>
              <select
                id="video-transition"
                value={transitionPref}
                onChange={(e) => setTransitionPref(e.target.value as "fade" | "zoom" | "wipe" | "flash")}
                className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
              >
                <option value="fade">Fade Suave</option>
                <option value="zoom">Zoom Dinâmico</option>
                <option value="wipe">Deslize Lateral (Wipe)</option>
                <option value="flash">Flash de Impacto</option>
              </select>
            </div>
            <div>
              <label htmlFor="video-soundtrack" className="block text-xs font-semibold text-[#081120]">
                Trilha sonora
              </label>
              <select
                id="video-soundtrack"
                value={soundtrackMood}
                onChange={(e) => setSoundtrackMood(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
              >
                {SOUNDTRACK_MOODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-4 text-[#081120]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="video-duration" className="text-sm font-semibold text-[#081120]">
                Duração do vídeo (sem limite de tempo)
              </label>
              <span className="font-mono-tech text-lg font-bold text-[#0b3ba8]">
                {formatTimecode(durationSeconds)}
              </span>
            </div>
            <input
              id="video-duration"
              type="range"
              min={15}
              max={Math.max(3600, durationSeconds)}
              step={15}
              value={durationSeconds}
              onChange={(e) => setDurationSeconds(Number(e.target.value))}
              className="mt-3 w-full accent-[#0b3ba8]"
            />
            <div className="mt-3 grid max-w-sm grid-cols-3 gap-2">
              <label className="text-[11px] text-[#5b6d87]">
                Horas
                <input
                  type="number"
                  min={0}
                  value={durHours}
                  onChange={(e) => setDurationHMS(Number(e.target.value) || 0, durMins, durSecs)}
                  className="mt-1 w-full rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1.5 font-mono-tech text-xs text-[#081120]"
                />
              </label>
              <label className="text-[11px] text-[#5b6d87]">
                Minutos
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={durMins}
                  onChange={(e) => setDurationHMS(durHours, Number(e.target.value) || 0, durSecs)}
                  className="mt-1 w-full rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1.5 font-mono-tech text-xs text-[#081120]"
                />
              </label>
              <label className="text-[11px] text-[#5b6d87]">
                Segundos
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={durSecs}
                  onChange={(e) => setDurationHMS(durHours, durMins, Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1.5 font-mono-tech text-xs text-[#081120]"
                />
              </label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {DURATION_PRESETS.map((preset) => (
                <button
                  key={preset.seconds}
                  type="button"
                  onClick={() => setDurationSeconds(preset.seconds)}
                  className={`cursor-pointer whitespace-nowrap rounded-full border px-3 py-1 font-mono-tech text-xs font-medium transition-colors ${
                    durationSeconds === preset.seconds
                      ? "border-[#0b3ba8] bg-[#0b3ba8] text-white"
                      : "border-[#dbe6f5] bg-white text-[#081120] hover:border-[#0b3ba8]"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#e4ebf5] bg-[#f8fbff] px-4 py-3">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between text-xs font-semibold text-[#334155]"
            >
              <span>Opções avançadas (narração, plataforma, ritmo e idioma)</span>
              <ChevronDown
                className={`h-4 w-4 text-[#0b3ba8] transition-transform ${showAdvanced ? "rotate-180" : ""}`}
              />
            </button>
            {showAdvanced && (
              <div className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label htmlFor="video-voice" className="block text-xs font-semibold text-[#081120]">
                      Tom da narração
                    </label>
                    <select
                      id="video-voice"
                      value={voiceTone}
                      onChange={(e) => setVoiceTone(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
                    >
                      <option value="Inspirador e Profissional">Inspirador e Profissional</option>
                      <option value="Energético e Viral">Energético e Viral</option>
                      <option value="Narrador de Documentário">Narrador de Documentário</option>
                      <option value="Didático e Calmo">Didático e Calmo</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="video-platform" className="block text-xs font-semibold text-[#081120]">
                      Plataforma
                    </label>
                    <select
                      id="video-platform"
                      value={platformPreset}
                      onChange={(e) => setPlatformPreset(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
                    >
                      <option value="YouTube / Aula">YouTube / Aula</option>
                      <option value="Reels / TikTok / Shorts">Reels / TikTok / Shorts</option>
                      <option value="VSL / Página de vendas">VSL / Página de vendas</option>
                      <option value="Documentário / Série">Documentário / Série</option>
                      <option value="Comercial / Anúncio">Comercial / Anúncio</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="video-pacing" className="block text-xs font-semibold text-[#081120]">
                      Ritmo de corte
                    </label>
                    <select
                      id="video-pacing"
                      value={pacing}
                      onChange={(e) => setPacing(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
                    >
                      <option value="Rápido e dinâmico">Rápido e dinâmico</option>
                      <option value="Equilibrado">Equilibrado</option>
                      <option value="Cinematográfico">Cinematográfico</option>
                      <option value="Calmo e contemplativo">Calmo e contemplativo</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="video-profile" className="block text-xs font-semibold text-[#081120]">
                      Estilo criativo da IA
                    </label>
                    <select
                      id="video-profile"
                      value={profile}
                      onChange={(e) => setProfile(e.target.value as GenerationProfileId)}
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
                    >
                      <option value="gemini">Gemini Cinema (Alta retenção)</option>
                      <option value="sol">Sol — Criativo & Emocional</option>
                      <option value="luna">Luna — Estratégico & Limpo</option>
                      <option value="editorial">Editorial Sofisticado</option>
                      <option value="impacto">Alta Conversão (VSL/Ads)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="video-lang" className="block text-xs font-semibold text-[#081120]">
                      Idioma
                    </label>
                    <select
                      id="video-lang"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as StudioLanguage)}
                      className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
                    >
                      <option value="pt-BR">Português (BR)</option>
                      <option value="en">Inglês (EN)</option>
                      <option value="es">Espanhol (ES)</option>
                    </select>
                  </div>
                </div>

                <VoicePicker
                  compact
                  label="Escolha a voz da narração (28 perfis de estúdio)"
                  selectedId={voicePersonaId}
                  onSelect={setVoicePersonaId}
                  language={language}
                  accent={voiceAccent}
                  onAccentChange={setVoiceAccent}
                  emotion={voiceEmotion}
                  onEmotionChange={setVoiceEmotion}
                  rate={voiceRate}
                  pitch={voicePitch}
                  onRateChange={setVoiceRate}
                  onPitchChange={setVoicePitch}
                  browserVoiceUri={browserVoiceUri}
                  onBrowserVoiceChange={setBrowserVoiceUri}
                  customVoiceUrl={customVoiceUrl}
                  onCustomVoiceChange={(url) => setCustomVoiceUrl(url)}
                />

                <div className="flex flex-wrap items-center gap-5">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#081120]">
                    <input
                      type="checkbox"
                      checked={includeHook}
                      onChange={(e) => setIncludeHook(e.target.checked)}
                      className="accent-[#0b3ba8]"
                    />
                    Gancho forte nos 5s iniciais
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#081120]">
                    <input
                      type="checkbox"
                      checked={includeMidCta}
                      onChange={(e) => setIncludeMidCta(e.target.checked)}
                      className="accent-[#0b3ba8]"
                    />
                    Chamada para ação no meio/fim
                  </label>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full cursor-pointer rounded-2xl bg-[#0b3ba8] px-7 py-3.5 text-sm font-bold uppercase tracking-wide text-white transition-colors hover:bg-[#092f87] disabled:opacity-60"
          >
            {loading ? (
              <span className="inline-flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                CRIANDO ROTEIRO E STORYBOARD...
              </span>
            ) : (
              "CRIAR ROTEIRO E STORYBOARD"
            )}
          </button>

          {error && (
            <p className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </p>
          )}
        </div>
      </form>

      {video && (
        <div className="space-y-6 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6">
          <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-5 lg:flex-row lg:items-start">
            <div>
              <p className="font-mono-tech text-xs text-[var(--primary)]">
                {formatTimecode(video.totalDurationSeconds)} · {video.aspectRatio} · {video.scenes.length} cenas · {Object.keys(attachedScenes).length} mídias reais anexadas
              </p>
              <h3 className="mt-1 font-display text-2xl font-extrabold text-[var(--foreground)]">
                {video.title}
              </h3>
              <p className="mt-1 max-w-2xl text-sm text-[var(--muted-foreground)]">
                {video.synopsis}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportWebM}
                disabled={exporting}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl bg-[#0b3ba8] px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-white hover:bg-[#092f87] disabled:opacity-60"
              >
                {exporting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Criando vídeo {exportProgress}%
                  </>
                ) : (
                  <>
                    <Film className="h-4 w-4" />
                    Criar Vídeo
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  const blob = generateVideoScriptPdfBlob(video);
                  onOpenPdf(blob, getSafeFilename(`${video.title}-roteiro`, "pdf"), `${video.title} — Roteiro`);
                }}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl bg-[#dfeefd] px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-[#0b3ba8] hover:bg-[#cfe5fb]"
              >
                <FileText className="h-4 w-4" />
                Criar Roteiro
              </button>
              {onSendToVideoEditor && (
                <button
                  type="button"
                  onClick={() => {
                    const thumb = canvasRef.current?.toDataURL("image/png");
                    onSendToVideoEditor({
                      id: `handoff-video-${Date.now()}`,
                      title: video.title,
                      mediaType: "subtitles",
                      dataUrl: thumb,
                      subtitles: video.scenes.map((sc, idx) => ({
                        id: `sub-${idx}`,
                        startSec: sc.startTimeSec,
                        endSec: sc.endTimeSec,
                        text: sc.onScreenText || sc.narration,
                      })),
                      target: "video_editor",
                    });
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl border border-[#0b3ba8] bg-white px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-[#0b3ba8] hover:bg-[#f4f8fd]"
                >
                  <Film className="h-4 w-4" />
                  Abrir no Estúdio de Vídeo
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const srt = generateSrtFromVideo(video);
                  downloadBlob(new Blob([srt], { type: "text/plain;charset=utf-8" }), getSafeFilename(video.title, "srt"));
                }}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] px-3.5 py-2.5 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--muted)]"
              >
                <Subtitles className="h-4 w-4" />
                .SRT
              </button>
              <button
                type="button"
                onClick={handleDownloadPromptsTxt}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] px-3.5 py-2.5 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--muted)]"
              >
                <Download className="h-4 w-4" />
                Prompts IAs .TXT
              </button>
              <button
                type="button"
                onClick={() => {
                  const blob = generateVideoScriptPdfBlob(video);
                  onOpenPdf(blob, getSafeFilename(`${video.title}-roteiro`, "pdf"), `${video.title} — Roteiro`);
                }}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-[var(--primary)] bg-[var(--accent)] px-3.5 py-2.5 text-xs font-semibold text-[var(--primary)]"
              >
                <Eye className="h-4 w-4" />
                Ver Roteiro PDF
              </button>
              <button
                type="button"
                onClick={handleExportVtt}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border)] px-3.5 py-2.5 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--muted)]"
              >
                <Subtitles className="h-4 w-4" />
                .VTT
              </button>
              <button
                type="button"
                onClick={handleDownloadThumbnailPng}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border)] px-3.5 py-2.5 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--muted)]"
              >
                <Camera className="h-4 w-4" />
                Thumbnail .PNG
              </button>
              <button
                type="button"
                onClick={handleExportMarkdown}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border)] px-3.5 py-2.5 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--muted)]"
              >
                <FileCode className="h-4 w-4" />
                Roteiro .MD
              </button>
              <button
                type="button"
                onClick={() => {
                  const blob = generateVideoScriptPdfBlob(video);
                  downloadBlob(blob, getSafeFilename(`${video.title}-roteiro`, "pdf"));
                }}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] px-3.5 py-2.5 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--muted)]"
              >
                <Download className="h-4 w-4" />
                PDF
              </button>
            </div>
          </div>
          {video.totalDurationSeconds > 30 && (
            <p className="text-[11px] text-[var(--muted-foreground)]">
              Nota: para vídeos acima de 30s, o arquivo <strong>.webm</strong> exporta um resumo visual animado (até 40s) com todas as cenas — o roteiro completo e legendas vão no <strong>PDF</strong> e no <strong>.SRT</strong>.
            </p>
          )}

          {exportError && (
            <p className="rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
              {exportError}
            </p>
          )}

          {/* Cinema Player + Editing Toolbar */}
          <div className="space-y-4">
            <div className="flex justify-center overflow-hidden rounded-2xl border border-[var(--border)] bg-slate-950 p-3">
              <canvas
                ref={canvasRef}
                width={canvasDims.w}
                height={canvasDims.h}
                className={`max-h-[480px] w-auto max-w-full rounded-xl shadow-lg ${
                  video.aspectRatio === "9:16"
                    ? "aspect-[9/16]"
                    : video.aspectRatio === "1:1"
                    ? "aspect-square"
                    : "aspect-video"
                }`}
              />
            </div>

            <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--muted)]/60 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full bg-[var(--primary)] px-5 py-2 text-xs font-semibold text-[var(--primary-foreground)]"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {isPlaying ? "Pausar" : "Reproduzir"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentTimeSec(0);
                    lastSpokenIndexRef.current = -1;
                  }}
                  aria-label="Reiniciar vídeo"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono-tech text-xs font-semibold text-[var(--foreground)]">
                  {formatTimecode(currentTimeSec)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={video.totalDurationSeconds}
                  value={currentTimeSec}
                  onChange={(e) => {
                    setCurrentTimeSec(Number(e.target.value));
                    lastSpokenIndexRef.current = -1;
                  }}
                  aria-label="Linha do tempo"
                  className="min-w-[120px] flex-1 accent-[var(--primary)]"
                />
                <span className="font-mono-tech text-xs text-[var(--muted-foreground)]">
                  {formatTimecode(video.totalDurationSeconds)}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] font-semibold text-[var(--muted-foreground)]">Legenda:</span>
                  {(
                    [
                      ["viral", "Viral / Reels"],
                      ["kinetic", "Cinética"],
                      ["cinema", "Cinema"],
                      ["minimal", "Keynote"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCaptionStyle(id)}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        captionStyle === id
                          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                          : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLetterbox((v) => !v)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                      letterbox
                        ? "border-[var(--primary)] bg-[var(--accent)] text-[var(--primary)]"
                        : "border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)]"
                    }`}
                  >
                    Cinema 2.39:1
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilmGrain((v) => !v)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                      filmGrain
                        ? "border-[var(--primary)] bg-[var(--accent)] text-[var(--primary)]"
                        : "border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)]"
                    }`}
                  >
                    Grão de Filme
                  </button>
                  <button
                    type="button"
                    onClick={() => setMusicEnabled((v) => !v)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                      musicEnabled
                        ? "border-[var(--primary)] bg-[var(--accent)] text-[var(--primary)]"
                        : "border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)]"
                    }`}
                  >
                    <Music2 className="h-3 w-3" />
                    Trilha
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpeechEnabled((v) => !v)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                      speechEnabled
                        ? "border-[var(--primary)] bg-[var(--accent)] text-[var(--primary)]"
                        : "border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)]"
                    }`}
                  >
                    {speechEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
                    Voz
                  </button>
                </div>
              </div>
              {speechEnabled && (
                <div className="mt-3">
                  <VoicePicker
                    compact
                    label="Voz da narração do vídeo"
                    selectedId={voicePersonaId}
                    onSelect={setVoicePersonaId}
                    language={language}
                    accent={voiceAccent}
                    onAccentChange={setVoiceAccent}
                    emotion={voiceEmotion}
                    onEmotionChange={setVoiceEmotion}
                    rate={voiceRate}
                    pitch={voicePitch}
                    onRateChange={setVoiceRate}
                    onPitchChange={setVoicePitch}
                    browserVoiceUri={browserVoiceUri}
                    onBrowserVoiceChange={setBrowserVoiceUri}
                    customVoiceUrl={customVoiceUrl}
                    onCustomVoiceChange={(url) => setCustomVoiceUrl(url)}
                  />
                </div>
              )}
            </div>
          </div>

          {/* HUB DAS IAs FAMOSAS DE VÍDEO */}
          {activeScene && (
            <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-display text-base font-bold text-[var(--foreground)]">
                    Ponte para as Principais IAs de Vídeo (Cena {String(activeScene.index).padStart(2, "0")})
                  </h4>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Copie o prompt pronto, gere o clipe na IA externa que preferir e anexe na cena abaixo para editar tudo aqui dentro.
                  </p>
                </div>
                <a
                  href="https://www.capcut.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--foreground)] hover:border-[var(--primary)]"
                >
                  Abrir CapCut
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {VIDEO_AI_HUB.map((ai) => (
                  <button
                    key={ai.id}
                    type="button"
                    onClick={() => setSelectedAi(ai.id)}
                    className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      selectedAi === ai.id
                        ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                        : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:border-[var(--primary)]"
                    }`}
                  >
                    {ai.name}
                  </button>
                ))}
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)]/55 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[var(--foreground)]">
                      {activeAiInfo.name} · <span className="font-normal text-[var(--primary)]">{activeAiInfo.tag}</span>
                    </p>
                    <p className="text-[11px] text-[var(--muted-foreground)]">{activeAiInfo.tip}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(getPromptForEngine(activeScene, selectedAi), `${activeScene.index}-${selectedAi}`)
                      }
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--primary-foreground)]"
                    >
                      {copiedKey === `${activeScene.index}-${selectedAi}` ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedKey === `${activeScene.index}-${selectedAi}` ? "Copiado!" : "Copiar Prompt"}
                    </button>
                    <a
                      href={activeAiInfo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--primary)] bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--primary)]"
                    >
                      Abrir {activeAiInfo.name.split(" ")[0]}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
                <p className="mt-3 rounded-lg bg-[var(--card)] p-3 font-mono-tech text-xs leading-relaxed text-[var(--foreground)]">
                  {getPromptForEngine(activeScene, selectedAi)}
                </p>
              </div>
            </div>
          )}

          {/* SEO Kit & Thumbnail Prompt */}
          {(video.seoTitle || video.thumbnailPrompt) && (
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[var(--foreground)]">Kit SEO (YouTube / Reels)</p>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        `Título: ${video.seoTitle}\n\nDescrição: ${video.seoDescription}\n\nTags: ${(video.tags || []).join(", ")}`,
                        "seo-kit"
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[var(--primary)]"
                  >
                    {copiedKey === "seo-kit" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedKey === "seo-kit" ? "Copiado!" : "Copiar SEO"}
                  </button>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-[var(--foreground)]">{video.seoTitle}</p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--muted-foreground)]">{video.seoDescription}</p>
                {video.tags?.length > 0 && (
                  <p className="mt-2 font-mono-tech text-[11px] text-[var(--primary)]">
                    {video.tags.map((t) => `#${t.replace(/^#/, "")}`).join("  ")}
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[var(--foreground)]">Prompt de Thumbnail</p>
                  <button
                    type="button"
                    onClick={() => handleCopy(video.thumbnailPrompt, "thumb-prompt")}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[var(--primary)]"
                  >
                    {copiedKey === "thumb-prompt" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedKey === "thumb-prompt" ? "Copiado!" : "Copiar"}
                  </button>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted-foreground)]">
                  {video.thumbnailPrompt}
                </p>
              </div>
            </div>
          )}

          {/* Scenes Timeline with inline editing, reorder, duplicate, add & media upload */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-2 font-display text-base font-bold text-[var(--foreground)]">
                <FileText className="h-4 w-4 text-[var(--primary)]" />
                Cenas da produção ({video.scenes.length} atos)
              </h4>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs text-[var(--muted-foreground)]">
                  Edite, reordene ou anexe foto/clipe (.jpg, .png, .mp4, .webm)
                </p>
                <button
                  type="button"
                  onClick={handleAddScene}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--primary)] bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--primary)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar Cena
                </button>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {video.scenes.map((scene, pos) => {
                const isActive = activeScene?.index === scene.index;
                const isEditing = editingSceneIdx === scene.index;
                const mediaKind = attachedScenes[scene.index];
                const archLabel = ARCHETYPE_LABELS[scene.visualArchetype || "abstract"] || "Cinema";
                return (
                  <div
                    key={scene.index}
                    className={`rounded-2xl border p-4 transition-colors ${
                      isActive
                        ? "border-[var(--primary)] bg-[var(--accent)]"
                        : "border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)]"
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tech text-[11px] font-semibold text-[var(--primary)]">
                            Editando Cena {String(scene.index).padStart(2, "0")}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSceneIdx(null);
                              onSaved(video);
                            }}
                            className="cursor-pointer rounded-full bg-[var(--primary)] px-3 py-1 text-[11px] font-semibold text-[var(--primary-foreground)]"
                          >
                            Concluir
                          </button>
                        </div>
                        <input
                          type="text"
                          value={scene.actTitle}
                          onChange={(e) => handleUpdateSceneField(scene.index, { actTitle: e.target.value })}
                          placeholder="Título da cena"
                          className="w-full rounded-lg border border-[var(--input)] bg-[var(--card)] px-2.5 py-1.5 text-xs text-[var(--foreground)]"
                        />
                        <input
                          type="text"
                          value={scene.onScreenText}
                          onChange={(e) => handleUpdateSceneField(scene.index, { onScreenText: e.target.value })}
                          placeholder="Texto na tela (legenda)"
                          className="w-full rounded-lg border border-[var(--input)] bg-[var(--card)] px-2.5 py-1.5 text-xs text-[var(--foreground)]"
                        />
                        <textarea
                          rows={3}
                          value={scene.narration}
                          onChange={(e) => handleUpdateSceneField(scene.index, { narration: e.target.value })}
                          placeholder="Narração desta cena"
                          className="w-full rounded-lg border border-[var(--input)] bg-[var(--card)] px-2.5 py-1.5 text-xs text-[var(--foreground)]"
                        />
                        <label className="inline-flex items-center gap-2 text-[11px] text-[var(--muted-foreground)]">
                          Cor destaque
                          <input
                            type="color"
                            value={/^#[0-9a-fA-F]{6}$/.test(scene.accentHex) ? scene.accentHex : "#2563EB"}
                            onChange={(e) => handleUpdateSceneField(scene.index, { accentHex: e.target.value })}
                            className="h-6 w-8 cursor-pointer rounded border border-[var(--border)] bg-transparent"
                          />
                        </label>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentTimeSec(scene.startTimeSec);
                          lastSpokenIndexRef.current = -1;
                        }}
                        className="w-full cursor-pointer text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-[var(--foreground)]">
                            {String(scene.index).padStart(2, "0")}. {scene.actTitle}
                          </span>
                          <span className="font-mono-tech shrink-0 text-xs text-[var(--primary)]">
                            {formatTimecode(scene.startTimeSec)} – {formatTimecode(scene.endTimeSec)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs font-semibold text-[var(--foreground)]">
                          “{scene.onScreenText}”
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--muted-foreground)]">
                          {scene.narration}
                        </p>
                      </button>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5">
                      <span className="font-mono-tech text-[10px] text-[var(--muted-foreground)]">
                        {archLabel} · {scene.cameraMovement}
                      </span>

                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingSceneIdx(isEditing ? null : scene.index)}
                          aria-label="Editar cena"
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:border-[var(--primary)]"
                        >
                          <PenLine className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicateScene(scene)}
                          aria-label="Duplicar cena"
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:border-[var(--primary)]"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={pos === 0}
                          onClick={() => handleMoveScene(scene.index, -1)}
                          aria-label="Subir cena"
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] disabled:opacity-40"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={pos === video.scenes.length - 1}
                          onClick={() => handleMoveScene(scene.index, 1)}
                          aria-label="Descer cena"
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] disabled:opacity-40"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        {video.scenes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteScene(scene.index)}
                            aria-label="Excluir cena"
                            className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-red-500"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                        <label className="ml-1 inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--foreground)] hover:border-[var(--primary)]">
                          <Upload className="h-3 w-3 text-[var(--primary)]" />
                          {mediaKind ? (mediaKind === "video" ? "Trocar" : "Trocar") : "Anexar"}
                          <input
                            type="file"
                            accept="image/*,video/mp4,video/webm"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleAttachMedia(scene.index, file);
                              e.target.value = "";
                            }}
                          />
                        </label>
                        {mediaKind && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMedia(scene.index)}
                            aria-label="Remover mídia da cena"
                            className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--card)] text-red-500"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
