import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlignLeft,
  Copy,
  Download,
  Film,
  ImagePlus,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Magnet,
  Music,
  Pause,
  Play,
  Plus,
  Save,
  Scissors,
  Sparkles,
  Trash2,
  Type,
  Unlock,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type {
  BrandKitData,
  HandoffMediaPayload,
  LibraryItem,
  PhotoFilterPresetId,
  SubtitleSegment,
  VideoEditorProjectData,
  VideoKenBurnsPreset,
  VideoResolutionId,
  VideoTimelineClip,
  VideoTimelineTrackType,
  VideoTransitionType,
} from "../types/studio";
import {
  computeTimelineDuration,
  exportTimelineToWebm,
  getResolutionDimensions,
  renderEditorFrame,
  type EditorMediaPool,
} from "../lib/videoRenderer";
import { formatTimecode } from "../lib/media";
import { downloadBlob, getSafeFilename, rasterizeSvgToDataUrl } from "../lib/pdf";
import { safeFetchJson } from "../lib/api";

interface VideoTimelineEditorProps {
  initialProject?: VideoEditorProjectData | null;
  pendingHandoff?: HandoffMediaPayload | null;
  library: LibraryItem[];
  brandKits: BrandKitData[];
  onConsumeHandoff?: () => void;
  onSaveProject: (project: VideoEditorProjectData) => Promise<void>;
  onSaveToLibrary: (title: string, subtitle: string, payload: unknown) => void;
}

const TRACK_CONFIG: Array<{
  id: VideoTimelineTrackType;
  label: string;
  chipClass: string;
  activeClass: string;
}> = [
  {
    id: "video",
    label: "Vídeo / Foto",
    chipClass: "border-[#bfdbfe] bg-[#dfeefd] text-[#081120]",
    activeClass: "border-[#0b3ba8] bg-[#0b3ba8] text-white",
  },
  {
    id: "overlay",
    label: "Logo / Camada",
    chipClass: "border-[#bae6fd] bg-[#e0f2fe] text-[#0c4a6e]",
    activeClass: "border-[#0284c7] bg-[#0284c7] text-white",
  },
  {
    id: "text",
    label: "Textos / Legendas",
    chipClass: "border-[#ddd6fe] bg-[#ede9fe] text-[#3b0764]",
    activeClass: "border-[#6d28d9] bg-[#6d28d9] text-white",
  },
  {
    id: "audio",
    label: "Áudio / Trilha",
    chipClass: "border-[#bbf7d0] bg-[#dcfce7] text-[#064e3b]",
    activeClass: "border-[#15803d] bg-[#15803d] text-white",
  },
];

const TRANSITIONS: Array<{ id: VideoTransitionType; label: string }> = [
  { id: "none", label: "Sem transição" },
  { id: "fade", label: "Fade suave" },
  { id: "zoom", label: "Zoom dinâmico" },
  { id: "wipe", label: "Deslizamento clássico" },
  { id: "slide_left", label: "Deslizar lateral" },
  { id: "slide_up", label: "Subir suave" },
  { id: "flash", label: "Flash branco" },
];

const KEN_BURNS_OPTIONS: Array<{ id: VideoKenBurnsPreset; label: string }> = [
  { id: "none", label: "Estático (Sem movimento)" },
  { id: "zoom_in", label: "Aproximação suave (Zoom In)" },
  { id: "zoom_out", label: "Afastamento suave (Zoom Out)" },
  { id: "pan_left", label: "Câmera para Esquerda" },
  { id: "pan_right", label: "Câmera para Direita" },
];

const FILTER_OPTIONS: Array<{ id: PhotoFilterPresetId; label: string }> = [
  { id: "original", label: "Original" },
  { id: "cinematografico", label: "Cinematográfico" },
  { id: "retrato", label: "Retrato" },
  { id: "vintage", label: "Vintage" },
  { id: "pb", label: "P&B" },
  { id: "hdr", label: "HDR" },
  { id: "paisagem", label: "Paisagem" },
  { id: "retro", label: "Retrô" },
  { id: "moderno", label: "Moderno" },
];

type AutoStylePreset = "reels" | "institucional" | "comercial" | "gospel";
type AutoPacePreset = "fast" | "normal" | "slow" | "sync_audio";

function createEmptyVideoProject(): VideoEditorProjectData {
  return {
    id: `video-proj-${Date.now()}`,
    name: "Novo Vídeo Timeline",
    aspectRatio: "16:9",
    resolution: "1080p",
    fps: 30,
    backgroundColor: "#081120",
    clips: [],
    updatedAt: new Date().toISOString(),
  };
}

function computeTimelineEndForTrack(clips: VideoTimelineClip[], track: VideoTimelineTrackType): number {
  let maxT = 0;
  for (const c of clips) {
    if (c.track === track) {
      const end = c.startTimeSec + Math.max(0.4, c.durationSec / Math.max(0.25, c.speed || 1));
      if (end > maxT) maxT = end;
    }
  }
  return Number(maxT.toFixed(2));
}

export function VideoTimelineEditor({
  initialProject,
  pendingHandoff,
  library,
  brandKits,
  onConsumeHandoff,
  onSaveProject,
  onSaveToLibrary,
}: VideoTimelineEditorProps) {
  const [project, setProject] = useState<VideoEditorProjectData>(() => initialProject || createEmptyVideoProject());
  const [selectedClipId, setSelectedClipId] = useState<string>(() => initialProject?.clips[0]?.id || "");
  const [playheadSec, setPlayheadSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [exportProgress, setExportProgress] = useState<number | null>(null);
  const [exportFilename, setExportFilename] = useState("meu-video-digital");
  const [statusMessage, setStatusMessage] = useState("");
  const [transcribing, setTranscribing] = useState(false);
  const [showLibraryImport, setShowLibraryImport] = useState(false);

  // Interactive Timeline controls
  const [pxPerSec, setPxPerSec] = useState(56);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [lockedTracks, setLockedTracks] = useState<Record<VideoTimelineTrackType, boolean>>({
    video: false,
    overlay: false,
    text: false,
    audio: false,
  });

  // Automation drawers
  const [showAutoPanel, setShowAutoPanel] = useState(false);
  const [autoStyle, setAutoStyle] = useState<AutoStylePreset>("reels");
  const [autoPace, setAutoPace] = useState<AutoPacePreset>("normal");
  const [batchTransition, setBatchTransition] = useState<VideoTransitionType>("fade");
  const [scriptText, setScriptText] = useState("");
  const [scriptStyle, setScriptStyle] = useState<VideoTimelineClip["textStyle"]>("viral_yellow");

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const timelineRulerRef = useRef<HTMLDivElement | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const subtitleAudioRef = useRef<HTMLInputElement | null>(null);
  const poolRef = useRef<EditorMediaPool>({
    images: new Map(),
    videos: new Map(),
    audios: new Map(),
  });
  const activeAudioCtxRef = useRef<AudioContext | null>(null);
  const activeAudioNodesRef = useRef<AudioBufferSourceNode[]>([]);

  // Drag / Trim state for timeline clips
  const clipDragRef = useRef<{
    active: boolean;
    mode: "move" | "trim_left" | "trim_right";
    clipId: string;
    track: VideoTimelineTrackType;
    startClientX: number;
    origStart: number;
    origDuration: number;
    origTrimStart: number;
    speed: number;
  }>({
    active: false,
    mode: "move",
    clipId: "",
    track: "video",
    startClientX: 0,
    origStart: 0,
    origDuration: 4,
    origTrimStart: 0,
    speed: 1,
  });

  useEffect(() => {
    if (initialProject) {
      setProject(initialProject);
      setSelectedClipId(initialProject.clips[0]?.id || "");
      setPlayheadSec(0);
      setIsPlaying(false);
    }
  }, [initialProject]);

  const totalDuration = useMemo(() => Math.max(8, computeTimelineDuration(project.clips)), [project.clips]);
  const timelineContentWidth = Math.max(760, Math.ceil((totalDuration + 2) * pxPerSec));

  const registerMediaSource = async (clip: VideoTimelineClip) => {
    if (!clip.srcDataUrl) return;
    const pool = poolRef.current;
    if (clip.mediaType === "image" && !pool.images.has(clip.srcDataUrl)) {
      const img = new Image();
      img.src = clip.srcDataUrl;
      await new Promise<void>((res) => {
        img.onload = () => res();
        img.onerror = () => res();
      });
      pool.images.set(clip.srcDataUrl, img);
    } else if (clip.mediaType === "video" && !pool.videos.has(clip.srcDataUrl)) {
      const vid = document.createElement("video");
      vid.src = clip.srcDataUrl;
      vid.muted = true;
      vid.playsInline = true;
      await new Promise<void>((res) => {
        vid.onloadedmetadata = () => res();
        vid.onerror = () => res();
      });
      pool.videos.set(clip.srcDataUrl, vid);
    } else if (clip.mediaType === "audio" && !pool.audios.has(clip.srcDataUrl)) {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const tmpCtx = new AudioCtx();
        const resp = await fetch(clip.srcDataUrl);
        const arr = await resp.arrayBuffer();
        const buf = await tmpCtx.decodeAudioData(arr);
        pool.audios.set(clip.srcDataUrl, buf);
        await tmpCtx.close();
      } catch {
        // ignore decode error
      }
    }
  };

  useEffect(() => {
    for (const clip of project.clips) {
      void registerMediaSource(clip);
    }
  }, [project.clips]);

  // Global window pointer listeners for smooth horizontal clip dragging & trimming
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const st = clipDragRef.current;
      if (!st.active) return;
      const dxSec = (e.clientX - st.startClientX) / pxPerSec;

      setProject((prev) => {
        const snapTargets: number[] = [0, playheadSec];
        if (snapEnabled) {
          for (const other of prev.clips) {
            if (other.id === st.clipId) continue;
            const eff = Math.max(0.4, other.durationSec / Math.max(0.25, other.speed || 1));
            snapTargets.push(other.startTimeSec, other.startTimeSec + eff);
          }
        }
        const applySnap = (val: number) => {
          if (!snapEnabled) return val;
          let best = val;
          let bestDiff = 0.22;
          for (const t of snapTargets) {
            const diff = Math.abs(val - t);
            if (diff < bestDiff) {
              bestDiff = diff;
              best = t;
            }
          }
          return best;
        };

        return {
          ...prev,
          clips: prev.clips.map((c) => {
            if (c.id !== st.clipId) return c;
            if (st.mode === "move") {
              const nextStart = Math.max(0, Number(applySnap(st.origStart + dxSec).toFixed(2)));
              return { ...c, startTimeSec: nextStart };
            }
            if (st.mode === "trim_right") {
              const origEff = st.origDuration / Math.max(0.25, st.speed);
              const nextEnd = applySnap(st.origStart + origEff + dxSec);
              const nextEff = Math.max(0.5, nextEnd - st.origStart);
              return { ...c, durationSec: Number((nextEff * Math.max(0.25, st.speed)).toFixed(2)) };
            }
            // trim_left
            const origEff = st.origDuration / Math.max(0.25, st.speed);
            const origEnd = st.origStart + origEff;
            const clampedStart = Math.max(0, Math.min(origEnd - 0.5, applySnap(st.origStart + dxSec)));
            const deltaStart = clampedStart - st.origStart;
            const nextDur = Math.max(0.5, st.origDuration - deltaStart * Math.max(0.25, st.speed));
            const nextTrim = Math.max(0, st.origTrimStart + deltaStart * Math.max(0.25, st.speed));
            return {
              ...c,
              startTimeSec: Number(clampedStart.toFixed(2)),
              durationSec: Number(nextDur.toFixed(2)),
              trimStartSec: Number(nextTrim.toFixed(2)),
            };
          }),
        };
      });
    };

    const onUp = () => {
      if (clipDragRef.current.active) {
        clipDragRef.current.active = false;
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [pxPerSec, snapEnabled, playheadSec]);

  // Consume incoming handoff media
  useEffect(() => {
    if (!pendingHandoff || pendingHandoff.target !== "video_editor") return;
    const appendTime = computeTimelineEndForTrack(
      project.clips,
      pendingHandoff.mediaType === "audio" ? "audio" : pendingHandoff.mediaType === "subtitles" ? "text" : "video",
    );
    if (pendingHandoff.mediaType === "subtitles" && pendingHandoff.subtitles?.length) {
      const newClips: VideoTimelineClip[] = pendingHandoff.subtitles.map((seg, i) => ({
        id: `clip-sub-${Date.now()}-${i}`,
        track: "text",
        name: `Legenda ${i + 1}`,
        mediaType: "subtitle",
        startTimeSec: seg.startSec,
        durationSec: Math.max(0.8, seg.endSec - seg.startSec),
        trimStartSec: 0,
        speed: 1,
        volume: 1,
        muted: false,
        transitionIn: "fade",
        transitionOut: "none",
        filterPreset: "original",
        opacity: 1,
        scale: 1,
        x: 0,
        y: 0,
        textContent: seg.text,
        textStyle: "subtitle",
        textColor: "#ffffff",
        textBgColor: "rgba(8, 17, 32, 0.78)",
        fontSize: 42,
      }));
      setProject((prev) => ({ ...prev, clips: [...prev.clips, ...newClips], updatedAt: new Date().toISOString() }));
      setStatusMessage(`${newClips.length} legendas adicionadas na linha do tempo.`);
    } else if (pendingHandoff.dataUrl) {
      const track: VideoTimelineTrackType = pendingHandoff.mediaType === "audio" ? "audio" : "video";
      const clip: VideoTimelineClip = {
        id: `clip-ho-${Date.now()}`,
        track,
        name: pendingHandoff.title || "Mídia Importada",
        mediaType: pendingHandoff.mediaType === "audio" ? "audio" : pendingHandoff.mediaType === "video" ? "video" : "image",
        startTimeSec: appendTime,
        durationSec: pendingHandoff.mediaType === "audio" ? 12 : 4,
        trimStartSec: 0,
        speed: 1,
        volume: 1,
        muted: false,
        audioFadeInSec: pendingHandoff.mediaType === "audio" ? 0.8 : 0,
        audioFadeOutSec: pendingHandoff.mediaType === "audio" ? 1.2 : 0,
        transitionIn: "fade",
        transitionOut: "none",
        kenBurns: pendingHandoff.mediaType === "image" ? "zoom_in" : "none",
        filterPreset: "original",
        opacity: 1,
        scale: 1,
        x: 0,
        y: 0,
        srcDataUrl: pendingHandoff.dataUrl,
      };
      setProject((prev) => ({ ...prev, clips: [...prev.clips, clip], updatedAt: new Date().toISOString() }));
      setSelectedClipId(clip.id);
      setStatusMessage(`"${clip.name}" adicionado ao Estúdio de Vídeo.`);
    }
    onConsumeHandoff?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingHandoff]);

  // Render preview frame whenever playhead or project changes
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const dims = getResolutionDimensions(project.aspectRatio, "720p");
    canvas.width = dims.w;
    canvas.height = dims.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    for (const clip of project.clips) {
      if (clip.mediaType === "video" && clip.srcDataUrl) {
        const vid = poolRef.current.videos.get(clip.srcDataUrl);
        if (vid && playheadSec >= clip.startTimeSec) {
          const targetTime = (clip.trimStartSec || 0) + (playheadSec - clip.startTimeSec) * (clip.speed || 1);
          if (Math.abs(vid.currentTime - targetTime) > 0.25 && vid.duration) {
            vid.currentTime = Math.min(vid.duration, targetTime);
          }
        }
      }
    }

    void renderEditorFrame(ctx, dims.w, dims.h, project, playheadSec, poolRef.current);
  }, [project, playheadSec]);

  const stopPreviewAudio = () => {
    activeAudioNodesRef.current.forEach((n) => {
      try {
        n.stop();
      } catch {
        // ignore
      }
    });
    activeAudioNodesRef.current = [];
    if (activeAudioCtxRef.current) {
      activeAudioCtxRef.current.close().catch(() => undefined);
      activeAudioCtxRef.current = null;
    }
  };

  // Playback loop
  useEffect(() => {
    if (!isPlaying) {
      stopPreviewAudio();
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const audioCtx = AudioCtx ? new AudioCtx() : null;
    activeAudioCtxRef.current = audioCtx;
    if (audioCtx) {
      for (const clip of project.clips) {
        if (clip.mediaType === "audio" && !clip.muted && clip.srcDataUrl) {
          const buf = poolRef.current.audios.get(clip.srcDataUrl);
          if (!buf) continue;
          const effDur = Math.max(0.2, clip.durationSec / Math.max(0.25, clip.speed || 1));
          const clipEnd = clip.startTimeSec + effDur;
          if (clipEnd <= playheadSec) continue;
          const src = audioCtx.createBufferSource();
          src.buffer = buf;
          src.playbackRate.value = Math.max(0.25, Math.min(4, clip.speed || 1));
          const gain = audioCtx.createGain();
          gain.gain.value = Math.max(0, Math.min(1.5, clip.volume ?? 1));
          src.connect(gain);
          gain.connect(audioCtx.destination);
          const delay = Math.max(0, clip.startTimeSec - playheadSec);
          const offset = (clip.trimStartSec || 0) + Math.max(0, playheadSec - clip.startTimeSec) * (clip.speed || 1);
          const playDur = Math.max(0.1, clipEnd - Math.max(playheadSec, clip.startTimeSec));
          src.start(audioCtx.currentTime + delay, Math.min(buf.duration, offset), playDur);
          activeAudioNodesRef.current.push(src);
        }
      }
    }

    const startWall = performance.now();
    const startTimeline = playheadSec;
    const timer = window.setInterval(() => {
      const next = startTimeline + (performance.now() - startWall) / 1000;
      if (next >= totalDuration) {
        setPlayheadSec(totalDuration);
        setIsPlaying(false);
      } else {
        setPlayheadSec(next);
      }
    }, 33);

    return () => {
      window.clearInterval(timer);
      stopPreviewAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying]);

  // Multi-file visual upload (sequentially queued automatically!)
  const handleUploadVisualMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    e.target.value = "";

    const newClips: VideoTimelineClip[] = [];
    let cursor = computeTimelineEndForTrack(project.clips, "video");
    const kbCycle: VideoKenBurnsPreset[] = ["zoom_in", "pan_left", "zoom_out", "pan_right"];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const isVideo = file.type.startsWith("video/");
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
        reader.readAsDataURL(file);
      });
      if (!dataUrl) continue;
      const dur = isVideo ? 6 : 4;
      newClips.push({
        id: `clip-${Date.now()}-${i}`,
        track: "video",
        name: file.name.replace(/\.[^.]+$/, ""),
        mediaType: isVideo ? "video" : "image",
        startTimeSec: Number(cursor.toFixed(2)),
        durationSec: dur,
        trimStartSec: 0,
        speed: 1,
        volume: 1,
        muted: false,
        transitionIn: i === 0 ? "fade" : "zoom",
        transitionOut: "none",
        kenBurns: isVideo ? "none" : kbCycle[i % kbCycle.length],
        filterPreset: "original",
        opacity: 1,
        scale: 1,
        x: 0,
        y: 0,
        srcDataUrl: dataUrl,
      });
      cursor += dur;
    }

    if (newClips.length) {
      setProject((prev) => ({
        ...prev,
        clips: [...prev.clips, ...newClips],
        updatedAt: new Date().toISOString(),
      }));
      setSelectedClipId(newClips[0].id);
      setStatusMessage(
        `${newClips.length} ${newClips.length > 1 ? "mídias adicionadas em sequência automática" : "mídia adicionada"} na linha do tempo.`,
      );
    }
  };

  const handleUploadAudioFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== "string") return;
      const dataUrl = reader.result;
      let detectedDur = 14;
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const arr = await (await fetch(dataUrl)).arrayBuffer();
        const buf = await ctx.decodeAudioData(arr);
        detectedDur = Math.max(2, Number(buf.duration.toFixed(1)));
        poolRef.current.audios.set(dataUrl, buf);
        await ctx.close();
      } catch {
        // fallback 14s
      }

      const startTimeSec = computeTimelineEndForTrack(project.clips, "audio");
      const clip: VideoTimelineClip = {
        id: `clip-aud-${Date.now()}`,
        track: "audio",
        name: file.name.replace(/\.[^.]+$/, ""),
        mediaType: "audio",
        startTimeSec,
        durationSec: detectedDur,
        trimStartSec: 0,
        speed: 1,
        volume: 1,
        muted: false,
        noiseReduction: false,
        audioFadeInSec: 0.8,
        audioFadeOutSec: 1.5,
        transitionIn: "none",
        transitionOut: "none",
        filterPreset: "original",
        opacity: 1,
        scale: 1,
        x: 0,
        y: 0,
        srcDataUrl: dataUrl,
      };
      setProject((prev) => ({ ...prev, clips: [...prev.clips, clip], updatedAt: new Date().toISOString() }));
      setSelectedClipId(clip.id);
      setStatusMessage(`Áudio "${clip.name}" (${detectedDur}s) carregado na trilha sonora.`);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleAddTextClip = (presetStyle: VideoTimelineClip["textStyle"] = "bold", defaultText = "NOVO TEXTO NA TELA") => {
    const clip: VideoTimelineClip = {
      id: `clip-txt-${Date.now()}`,
      track: "text",
      name: presetStyle === "lower_third" ? "Tarja Nome" : presetStyle === "viral_yellow" ? "Legenda Viral" : "Título",
      mediaType: presetStyle === "subtitle" || presetStyle === "viral_yellow" ? "subtitle" : "text",
      startTimeSec: Number(playheadSec.toFixed(1)),
      durationSec: 3.5,
      trimStartSec: 0,
      speed: 1,
      volume: 1,
      muted: false,
      transitionIn: "slide_up",
      transitionOut: "fade",
      filterPreset: "original",
      opacity: 1,
      scale: 1,
      x: 0,
      y: 0,
      textContent: defaultText,
      textStyle: presetStyle,
      textColor: presetStyle === "viral_yellow" ? "#fde047" : "#ffffff",
      textBgColor: "rgba(11, 59, 168, 0.86)",
      fontSize: presetStyle === "viral_yellow" ? 48 : 50,
    };
    setProject((prev) => ({ ...prev, clips: [...prev.clips, clip], updatedAt: new Date().toISOString() }));
    setSelectedClipId(clip.id);
  };

  const handleAutoSubtitlesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setTranscribing(true);
    setStatusMessage("Transcrevendo áudio com IA para gerar legendas sincronizadas...");
    try {
      const base64DataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
        reader.readAsDataURL(file);
      });
      const pureB64 = base64DataUrl.includes(",") ? base64DataUrl.split(",")[1] : base64DataUrl;
      const data = await safeFetchJson<{ segments: SubtitleSegment[] }>("/api/ai/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64: pureB64,
          mimeType: file.type || "audio/webm",
          language: "pt-BR",
        }),
      });
      if (data.segments?.length) {
        const subClips: VideoTimelineClip[] = data.segments.map((seg, idx) => ({
          id: `clip-sub-${Date.now()}-${idx}`,
          track: "text",
          name: `Legenda #${idx + 1}`,
          mediaType: "subtitle",
          startTimeSec: seg.startSec,
          durationSec: Math.max(0.8, seg.endSec - seg.startSec),
          trimStartSec: 0,
          speed: 1,
          volume: 1,
          muted: false,
          transitionIn: "fade",
          transitionOut: "none",
          filterPreset: "original",
          opacity: 1,
          scale: 1,
          x: 0,
          y: 0,
          textContent: seg.text,
          textStyle: "viral_yellow",
          textColor: "#fde047",
          textBgColor: "rgba(8, 17, 32, 0.8)",
          fontSize: 42,
        }));
        setProject((prev) => ({
          ...prev,
          clips: [...prev.clips, ...subClips],
          updatedAt: new Date().toISOString(),
        }));
        setStatusMessage(`${subClips.length} legendas sincronizadas inseridas na trilha de Textos.`);
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Erro ao gerar legendas automáticas.");
    } finally {
      setTranscribing(false);
    }
    e.target.value = "";
  };

  // === AUTOMATION SUITE ===
  const handleCloseAllGaps = () => {
    setProject((prev) => {
      const nextClips: VideoTimelineClip[] = [];
      for (const tr of TRACK_CONFIG) {
        const sorted = prev.clips
          .filter((c) => c.track === tr.id)
          .sort((a, b) => a.startTimeSec - b.startTimeSec);
        if (tr.id === "text" || tr.id === "overlay") {
          nextClips.push(...sorted);
          continue;
        }
        let cursor = 0;
        for (const clip of sorted) {
          const effDur = Math.max(0.4, clip.durationSec / Math.max(0.25, clip.speed || 1));
          nextClips.push({ ...clip, startTimeSec: Number(cursor.toFixed(2)) });
          cursor += effDur;
        }
      }
      return { ...prev, clips: nextClips, updatedAt: new Date().toISOString() };
    });
    setStatusMessage("Lacunas fechadas automaticamente nas trilhas de vídeo e áudio.");
  };

  const handleApplyTransitionToAll = () => {
    setProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) =>
        c.track === "video" || c.track === "overlay"
          ? { ...c, transitionIn: batchTransition, transitionOut: batchTransition === "flash" ? "none" : "fade" }
          : c,
      ),
      updatedAt: new Date().toISOString(),
    }));
    setStatusMessage("Transição aplicada automaticamente em todos os clipes visuais.");
  };

  const handleAutoAssembleTimeline = () => {
    const visualClips = project.clips
      .filter((c) => c.track === "video")
      .sort((a, b) => a.startTimeSec - b.startTimeSec);
    if (visualClips.length === 0) {
      setStatusMessage("Importe fotos ou vídeos primeiro para a montagem automática funcionar.");
      return;
    }

    const audioClips = project.clips.filter((c) => c.track === "audio");
    const totalAudioSec = audioClips.reduce(
      (sum, a) => sum + Math.max(1, a.durationSec / Math.max(0.25, a.speed || 1)),
      0,
    );

    const perSceneSec =
      autoPace === "sync_audio" && totalAudioSec > 1
        ? Math.max(1.4, Number((totalAudioSec / visualClips.length).toFixed(2)))
        : autoPace === "fast"
          ? 2.5
          : autoPace === "slow"
            ? 5.8
            : 4.0;

    const styleConfig: Record<
      AutoStylePreset,
      {
        filter: PhotoFilterPresetId;
        transitions: VideoTransitionType[];
        kb: VideoKenBurnsPreset[];
        textStyle: VideoTimelineClip["textStyle"];
      }
    > = {
      reels: {
        filter: "moderno",
        transitions: ["zoom", "slide_left", "flash", "slide_up"],
        kb: ["zoom_in", "pan_left", "zoom_out", "pan_right"],
        textStyle: "viral_yellow",
      },
      institucional: {
        filter: "cinematografico",
        transitions: ["fade", "slide_up", "fade"],
        kb: ["zoom_in", "pan_right", "zoom_out"],
        textStyle: "lower_third",
      },
      comercial: {
        filter: "hdr",
        transitions: ["flash", "zoom", "wipe"],
        kb: ["zoom_in", "zoom_in", "pan_left"],
        textStyle: "bold",
      },
      gospel: {
        filter: "retrato",
        transitions: ["fade", "fade", "slide_up"],
        kb: ["zoom_in", "zoom_out", "pan_right"],
        textStyle: "subtitle",
      },
    };

    const cfg = styleConfig[autoStyle];
    let cursor = 0;

    const rebuiltVideo = visualClips.map((c, idx) => {
      const start = Number(cursor.toFixed(2));
      const dur = c.mediaType === "image" ? perSceneSec : c.durationSec;
      cursor += dur / Math.max(0.25, c.speed || 1);
      return {
        ...c,
        startTimeSec: start,
        durationSec: Number(dur.toFixed(2)),
        transitionIn: cfg.transitions[idx % cfg.transitions.length],
        transitionOut: idx === visualClips.length - 1 ? ("fade" as VideoTransitionType) : ("none" as VideoTransitionType),
        kenBurns: c.mediaType === "image" ? cfg.kb[idx % cfg.kb.length] : c.kenBurns || "none",
        filterPreset: cfg.filter,
      };
    });

    const otherClips = project.clips
      .filter((c) => c.track !== "video")
      .map((c) =>
        c.track === "audio"
          ? { ...c, audioFadeInSec: 0.8, audioFadeOutSec: 1.5 }
          : c,
      );

    // If no text exists yet, add a crisp intro title automatically
    const hasText = otherClips.some((c) => c.track === "text");
    if (!hasText) {
      otherClips.push({
        id: `clip-auto-title-${Date.now()}`,
        track: "text",
        name: "Abertura Automática",
        mediaType: "text",
        startTimeSec: 0.2,
        durationSec: Math.min(3.5, Math.max(2, perSceneSec)),
        trimStartSec: 0,
        speed: 1,
        volume: 1,
        muted: false,
        transitionIn: "slide_up",
        transitionOut: "fade",
        filterPreset: "original",
        opacity: 1,
        scale: 1,
        x: 0,
        y: 0,
        textContent: project.name.toUpperCase(),
        textStyle: cfg.textStyle,
        textColor: cfg.textStyle === "viral_yellow" ? "#fde047" : "#ffffff",
        textBgColor: "rgba(8, 17, 32, 0.82)",
        fontSize: 48,
      });
    }

    setProject((prev) => ({
      ...prev,
      clips: [...rebuiltVideo, ...otherClips],
      updatedAt: new Date().toISOString(),
    }));
    setPlayheadSec(0);
    setStatusMessage(
      `Montagem automática (${autoStyle.toUpperCase()}) aplicada em ${rebuiltVideo.length} cenas com movimento e transições.`,
    );
  };

  const handleGenerateScriptScenes = () => {
    const lines = scriptText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) {
      setStatusMessage("Cole ou digite frases (uma por linha) para gerar legendas automáticas.");
      return;
    }
    const baseDur = Math.max(4, computeTimelineDuration(project.clips.filter((c) => c.track === "video")));
    const segDur = Math.max(1.8, Number((baseDur / lines.length).toFixed(2)));
    let cursor = 0;
    const generated: VideoTimelineClip[] = lines.map((line, idx) => {
      const start = Number(cursor.toFixed(2));
      cursor += segDur;
      return {
        id: `clip-scr-${Date.now()}-${idx}`,
        track: "text",
        name: `Cena ${idx + 1}`,
        mediaType: scriptStyle === "subtitle" || scriptStyle === "viral_yellow" ? "subtitle" : "text",
        startTimeSec: start,
        durationSec: segDur,
        trimStartSec: 0,
        speed: 1,
        volume: 1,
        muted: false,
        transitionIn: "slide_up",
        transitionOut: "fade",
        filterPreset: "original",
        opacity: 1,
        scale: 1,
        x: 0,
        y: 0,
        textContent: line,
        textStyle: scriptStyle,
        textColor: scriptStyle === "viral_yellow" ? "#fde047" : "#ffffff",
        textBgColor: "rgba(8, 17, 32, 0.82)",
        fontSize: scriptStyle === "viral_yellow" ? 44 : 42,
      };
    });

    setProject((prev) => ({
      ...prev,
      clips: [...prev.clips, ...generated],
      updatedAt: new Date().toISOString(),
    }));
    setScriptText("");
    setStatusMessage(`${generated.length} frases de roteiro distribuídas automaticamente na trilha de Textos.`);
  };

  const selectedClip = project.clips.find((c) => c.id === selectedClipId) || null;

  const updateSelectedClip = (patch: Partial<VideoTimelineClip>) => {
    if (!selectedClip) return;
    setProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === selectedClip.id ? { ...c, ...patch } : c)),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleSplitAtPlayhead = () => {
    if (!selectedClip) return;
    const effDur = selectedClip.durationSec / Math.max(0.25, selectedClip.speed || 1);
    if (playheadSec <= selectedClip.startTimeSec + 0.25 || playheadSec >= selectedClip.startTimeSec + effDur - 0.25) {
      setStatusMessage("Posicione a agulha vermelha dentro do clipe selecionado para dividir.");
      return;
    }
    const leftDur = (playheadSec - selectedClip.startTimeSec) * (selectedClip.speed || 1);
    const rightDur = Math.max(0.4, selectedClip.durationSec - leftDur);
    const leftPart: VideoTimelineClip = { ...selectedClip, durationSec: Number(leftDur.toFixed(2)) };
    const rightPart: VideoTimelineClip = {
      ...selectedClip,
      id: `clip-split-${Date.now()}`,
      name: `${selectedClip.name} (2)`,
      startTimeSec: Number(playheadSec.toFixed(2)),
      durationSec: Number(rightDur.toFixed(2)),
      trimStartSec: Number(((selectedClip.trimStartSec || 0) + leftDur).toFixed(2)),
    };
    setProject((prev) => ({
      ...prev,
      clips: prev.clips.flatMap((c) => (c.id === selectedClip.id ? [leftPart, rightPart] : [c])),
      updatedAt: new Date().toISOString(),
    }));
    setSelectedClipId(rightPart.id);
    setStatusMessage("Clipe dividido na agulha de reprodução.");
  };

  const handleDuplicateSelectedClip = () => {
    if (!selectedClip) return;
    const effDur = selectedClip.durationSec / Math.max(0.25, selectedClip.speed || 1);
    const copy: VideoTimelineClip = {
      ...selectedClip,
      id: `clip-dup-${Date.now()}`,
      name: `${selectedClip.name} (Cópia)`,
      startTimeSec: +(selectedClip.startTimeSec + effDur).toFixed(2),
    };
    setProject((prev) => ({ ...prev, clips: [...prev.clips, copy], updatedAt: new Date().toISOString() }));
    setSelectedClipId(copy.id);
  };

  const handleRippleDeleteClip = () => {
    if (!selectedClip) return;
    const removedTrack = selectedClip.track;
    const removedStart = selectedClip.startTimeSec;
    const removedDur = selectedClip.durationSec / Math.max(0.25, selectedClip.speed || 1);
    setProject((prev) => ({
      ...prev,
      clips: prev.clips
        .filter((c) => c.id !== selectedClip.id)
        .map((c) =>
          c.track === removedTrack && c.startTimeSec > removedStart
            ? { ...c, startTimeSec: Math.max(0, Number((c.startTimeSec - removedDur).toFixed(2))) }
            : c,
        ),
      updatedAt: new Date().toISOString(),
    }));
    setSelectedClipId("");
    setStatusMessage("Clipe removido e clipes seguintes encostados automaticamente.");
  };

  const handleJoinNextClip = () => {
    if (!selectedClip) return;
    const sameTrack = project.clips
      .filter((c) => c.track === selectedClip.track && c.id !== selectedClip.id && c.startTimeSec >= selectedClip.startTimeSec)
      .sort((a, b) => a.startTimeSec - b.startTimeSec);
    if (!sameTrack.length) {
      setStatusMessage("Não há outro clipe após este na mesma trilha para juntar.");
      return;
    }
    const nextClip = sameTrack[0];
    const effEnd = selectedClip.startTimeSec + selectedClip.durationSec / Math.max(0.25, selectedClip.speed || 1);
    setProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === nextClip.id ? { ...c, startTimeSec: Number(effEnd.toFixed(2)) } : c)),
      updatedAt: new Date().toISOString(),
    }));
    setStatusMessage("Clipe seguinte encostado sem lacunas.");
  };

  const handleAddKeyframe = () => {
    if (!selectedClip) return;
    const localTime = Math.max(0, Number((playheadSec - selectedClip.startTimeSec).toFixed(2)));
    const nextKfs = [
      ...(selectedClip.keyframes || []).filter((k) => Math.abs(k.timeOffsetSec - localTime) > 0.1),
      {
        timeOffsetSec: localTime,
        opacity: selectedClip.opacity,
        scale: selectedClip.scale,
        x: selectedClip.x,
        y: selectedClip.y,
      },
    ];
    updateSelectedClip({ keyframes: nextKfs });
    setStatusMessage(`Keyframe gravado em +${localTime}s.`);
  };

  const handleExportVideo = async () => {
    if (project.clips.length === 0) {
      setStatusMessage("Adicione pelo menos um clipe antes de exportar o vídeo.");
      return;
    }
    setIsPlaying(false);
    setExportProgress(0);
    try {
      const blob = await exportTimelineToWebm(project, poolRef.current, (pct) => setExportProgress(pct));
      downloadBlob(blob, getSafeFilename(exportFilename || project.name, "webm"));
      setStatusMessage("Vídeo renderizado e baixado em .WebM!");
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Erro ao exportar vídeo.");
    } finally {
      setExportProgress(null);
    }
  };

  const handleSaveVault = async () => {
    const thumb = previewCanvasRef.current?.toDataURL("image/jpeg", 0.65);
    const next: VideoEditorProjectData = {
      ...project,
      thumbnailDataUrl: thumb,
      updatedAt: new Date().toISOString(),
    };
    setProject(next);
    await onSaveProject(next);
    setStatusMessage("Projeto salvo no cofre do ESTUDO DIGITAL.");
  };

  const handleSaveCopyLibrary = () => {
    onSaveToLibrary(project.name, `${project.aspectRatio} · ${project.resolution} · ${project.clips.length} clipes`, {
      title: project.name,
      ...project,
      createdAt: new Date().toISOString(),
    });
    setStatusMessage("Projeto copiado para Minha Biblioteca.");
  };

  const scrubTimelineRuler = (clientX: number) => {
    const el = timelineRulerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, clientX - rect.left);
    const nextSec = Math.min(totalDuration, Number((x / pxPerSec).toFixed(2)));
    setIsPlaying(false);
    setPlayheadSec(nextSec);
  };

  // Ruler tick spacing adapts to zoom
  const tickIntervalSec = pxPerSec >= 80 ? 1 : pxPerSec >= 45 ? 2 : 5;
  const rulerTicks: number[] = [];
  for (let s = 0; s <= Math.ceil(totalDuration + 1); s += tickIntervalSec) {
    rulerTicks.push(s);
  }

  return (
    <div className="space-y-3">
      {/* Row 1: Project Header & Video Format Settings */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#e4ebf5] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={project.name}
            onChange={(e) => setProject((p) => ({ ...p, name: e.target.value }))}
            aria-label="Nome do projeto de vídeo"
            className="w-52 rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3 py-1.5 text-sm font-bold text-[#081120] focus:border-[#0b3ba8] focus:outline-none sm:w-60"
          />
          <select
            value={project.aspectRatio}
            onChange={(e) => setProject((p) => ({ ...p, aspectRatio: e.target.value as "16:9" | "9:16" | "1:1" }))}
            className="rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-xs font-semibold"
          >
            <option value="16:9">Horizontal 16:9 (YouTube)</option>
            <option value="9:16">Vertical 9:16 (Reels/Shorts/TikTok)</option>
            <option value="1:1">Quadrado 1:1 (Feed)</option>
          </select>
          <select
            value={project.resolution}
            onChange={(e) => setProject((p) => ({ ...p, resolution: e.target.value as VideoResolutionId }))}
            className="rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-xs font-semibold"
          >
            <option value="720p">720p HD</option>
            <option value="1080p">1080p Full HD</option>
            <option value="4k">4K Ultra HD</option>
          </select>
          <select
            value={project.fps}
            onChange={(e) => setProject((p) => ({ ...p, fps: Number(e.target.value) as 24 | 30 | 60 }))}
            className="rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-xs font-semibold"
          >
            <option value={24}>24 FPS</option>
            <option value={30}>30 FPS</option>
            <option value={60}>60 FPS</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAutoPanel((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
              showAutoPanel
                ? "bg-[#0b3ba8] text-white"
                : "border border-[#bfdbfe] bg-[#dfeefd] text-[#0b3ba8] hover:bg-[#cde4fc]"
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            Assistente Automático
          </button>
          <button
            type="button"
            onClick={() => void handleSaveVault()}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#081120] px-3.5 py-1.5 text-xs font-bold text-white"
          >
            <Save className="h-3.5 w-3.5" />
            Salvar
          </button>
          <button
            type="button"
            onClick={handleSaveCopyLibrary}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#0b3ba8] bg-white px-3 py-1.5 text-xs font-bold text-[#0b3ba8]"
          >
            Para Biblioteca
          </button>
        </div>
      </div>

      {/* Automation Drawer */}
      {showAutoPanel && (
        <div className="grid gap-3 rounded-2xl border border-[#bfdbfe] bg-[#f4f8fd] p-4 lg:grid-cols-12">
          {/* 1-Click Auto Assemble */}
          <div className="space-y-2.5 rounded-xl border border-[#dbe6f5] bg-white p-3.5 lg:col-span-6">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#081120]">
                <Wand2 className="h-3.5 w-3.5 text-[#0b3ba8]" />
                Montagem Automática em 1 Clique
              </p>
              <span className="text-[10px] font-semibold text-[#64748b]">Movimento + Transições + Filtro</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-[#475569]">Estilo da Edição</label>
                <select
                  value={autoStyle}
                  onChange={(e) => setAutoStyle(e.target.value as AutoStylePreset)}
                  className="mt-1 w-full rounded-lg border border-[#dbe6f5] px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="reels">Reels / Viral Dinâmico</option>
                  <option value="institucional">Institucional Suave</option>
                  <option value="comercial">Comercial / Produto</option>
                  <option value="gospel">Gospel / Mensagem</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#475569]">Ritmo das Cenas</label>
                <select
                  value={autoPace}
                  onChange={(e) => setAutoPace(e.target.value as AutoPacePreset)}
                  className="mt-1 w-full rounded-lg border border-[#dbe6f5] px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="fast">Rápido (2.5s por foto)</option>
                  <option value="normal">Equilibrado (4.0s por foto)</option>
                  <option value="slow">Calmo (5.8s por foto)</option>
                  <option value="sync_audio">Sincronizar ao Áudio</option>
                </select>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleAutoAssembleTimeline}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#092f87]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Aplicar Montagem Automática
              </button>
              <button
                type="button"
                onClick={handleCloseAllGaps}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-semibold text-[#334155]"
              >
                Fechar Lacunas
              </button>
            </div>
            <div className="flex items-center gap-2 border-t border-[#f1f5f9] pt-2">
              <select
                value={batchTransition}
                onChange={(e) => setBatchTransition(e.target.value as VideoTransitionType)}
                className="flex-1 rounded-lg border border-[#dbe6f5] px-2 py-1 text-xs"
              >
                {TRANSITIONS.map((t) => (
                  <option key={t.id} value={t.id}>Transição em todos: {t.label}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleApplyTransitionToAll}
                className="cursor-pointer whitespace-nowrap rounded-lg bg-[#dfeefd] px-3 py-1 text-xs font-bold text-[#0b3ba8]"
              >
                Aplicar em Todos
              </button>
            </div>
          </div>

          {/* Script-to-Timeline Auto Captions */}
          <div className="space-y-2 rounded-xl border border-[#dbe6f5] bg-white p-3.5 lg:col-span-6">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#081120]">
                <AlignLeft className="h-3.5 w-3.5 text-[#0b3ba8]" />
                Roteiro para Cenas de Texto Automáticas
              </p>
              <select
                value={scriptStyle || "viral_yellow"}
                onChange={(e) => setScriptStyle(e.target.value as VideoTimelineClip["textStyle"])}
                className="rounded-lg border border-[#dbe6f5] px-2 py-1 text-[11px] font-semibold"
              >
                <option value="viral_yellow">Legenda Viral Amarela</option>
                <option value="subtitle">Legenda Clássica</option>
                <option value="lower_third">Tarja Jornal</option>
                <option value="bold">Título Forte</option>
              </select>
            </div>
            <textarea
              rows={3}
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              placeholder={"Cole suas frases aqui (uma por linha).\nEx:\nTransforme suas ideias em vídeos profissionais\nCom edição automática na hora!"}
              className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fbff] p-2.5 text-xs focus:border-[#0b3ba8] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleGenerateScriptScenes}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#081120] px-3.5 py-2 text-xs font-bold text-white"
            >
              <Type className="h-3.5 w-3.5" />
              Gerar Legendas na Timeline
            </button>
          </div>
        </div>
      )}

      {/* Main Editor Grid: Preview Monitor + Selected Clip Inspector */}
      <div className="grid gap-3 lg:grid-cols-12">
        {/* Preview Monitor & Media Importers */}
        <div className="space-y-3 rounded-2xl border border-[#e4ebf5] bg-white p-3.5 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-1.5">
            <input ref={mediaInputRef} type="file" multiple accept="video/*,image/*" onChange={(e) => void handleUploadVisualMedia(e)} className="hidden" />
            <input ref={audioInputRef} type="file" accept="audio/*" onChange={handleUploadAudioFile} className="hidden" />
            <input ref={subtitleAudioRef} type="file" accept="audio/*,video/*" onChange={(e) => void handleAutoSubtitlesUpload(e)} className="hidden" />

            <button
              type="button"
              onClick={() => mediaInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0b3ba8] px-3 py-1.5 text-xs font-bold text-white"
            >
              <Upload className="h-3.5 w-3.5" />
              Importar Fotos/Vídeos
            </button>
            <button
              type="button"
              onClick={() => audioInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#dfeefd] px-3 py-1.5 text-xs font-bold text-[#0b3ba8]"
            >
              <Music className="h-3.5 w-3.5" />
              Trilha / Áudio
            </button>
            <button
              type="button"
              onClick={() => handleAddTextClip("bold", "NOVO TÍTULO")}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#081120]"
            >
              <Type className="h-3.5 w-3.5 text-[#0b3ba8]" />
              + Texto
            </button>
            <button
              type="button"
              onClick={() => handleAddTextClip("viral_yellow", "LEGENDA DESTAQUE")}
              className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#081120]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#d97706]" />
              Legenda Viral
            </button>
            <button
              type="button"
              disabled={transcribing}
              onClick={() => subtitleAudioRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#081120] disabled:opacity-50"
            >
              {transcribing ? <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0b3ba8]" /> : <Sparkles className="h-3.5 w-3.5 text-[#0b3ba8]" />}
              Legendar Áudio IA
            </button>
            <button
              type="button"
              onClick={() => setShowLibraryImport((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#081120]"
            >
              <ImagePlus className="h-3.5 w-3.5 text-[#0b3ba8]" />
              Biblioteca
            </button>
          </div>

          {showLibraryImport && (
            <div className="flex flex-wrap gap-2 rounded-xl border border-[#dbe6f5] bg-[#f8fbff] p-3">
              {brandKits.map((k) =>
                k.logoDataUrl ? (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => {
                      const clip: VideoTimelineClip = {
                        id: `clip-logo-${Date.now()}`,
                        track: "overlay",
                        name: `Logo ${k.name}`,
                        mediaType: "image",
                        startTimeSec: Number(playheadSec.toFixed(1)),
                        durationSec: 5,
                        trimStartSec: 0,
                        speed: 1,
                        volume: 1,
                        muted: false,
                        transitionIn: "fade",
                        transitionOut: "fade",
                        filterPreset: "original",
                        opacity: 1,
                        scale: 0.75,
                        x: -0.28,
                        y: -0.28,
                        srcDataUrl: k.logoDataUrl,
                      };
                      setProject((p) => ({ ...p, clips: [...p.clips, clip] }));
                      setSelectedClipId(clip.id);
                      setShowLibraryImport(false);
                    }}
                    className="cursor-pointer rounded-lg border border-[#0b3ba8]/30 bg-white px-2.5 py-1 text-xs font-semibold text-[#0b3ba8]"
                  >
                    Logo: {k.name}
                  </button>
                ) : null,
              )}
              {library.slice(0, 8).map((item) => {
                const payload = item.payload as Record<string, unknown> | null;
                const imgUrl = (payload?.coverImageDataUrl as string) || (payload?.dataUrl as string);
                const svg = payload?.svgCode as string | undefined;
                if (!imgUrl && !svg) return null;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={async () => {
                      const src = imgUrl || (svg ? await rasterizeSvgToDataUrl(svg, 1280, 720) : "");
                      if (!src) return;
                      const clip: VideoTimelineClip = {
                        id: `clip-lib-${Date.now()}`,
                        track: "video",
                        name: item.title,
                        mediaType: "image",
                        startTimeSec: computeTimelineEndForTrack(project.clips, "video"),
                        durationSec: 4,
                        trimStartSec: 0,
                        speed: 1,
                        volume: 1,
                        muted: false,
                        transitionIn: "fade",
                        transitionOut: "none",
                        kenBurns: "zoom_in",
                        filterPreset: "original",
                        opacity: 1,
                        scale: 1,
                        x: 0,
                        y: 0,
                        srcDataUrl: src,
                      };
                      setProject((p) => ({ ...p, clips: [...p.clips, clip] }));
                      setSelectedClipId(clip.id);
                      setShowLibraryImport(false);
                    }}
                    className="cursor-pointer rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1 text-xs font-medium text-[#081120]"
                  >
                    {item.title}
                  </button>
                );
              })}
            </div>
          )}

          {/* Live Video Preview Monitor */}
          <div className="flex h-[320px] items-center justify-center rounded-2xl bg-[#081120] p-3">
            <canvas
              ref={previewCanvasRef}
              className="max-h-full max-w-full rounded-lg object-contain shadow-md"
            />
          </div>

          {/* Transport Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#e4ebf5] bg-[#f8fbff] px-3 py-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#0b3ba8] text-white"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
              </button>
              <span className="font-mono-tech text-xs font-bold tabular-nums text-[#081120]">
                {formatTimecode(playheadSec)} / {formatTimecode(totalDuration)}
              </span>
            </div>

            <div className="min-w-[140px] flex-1">
              <input
                type="range"
                min={0}
                max={totalDuration}
                step={0.05}
                value={Math.min(playheadSec, totalDuration)}
                onChange={(e) => {
                  setIsPlaying(false);
                  setPlayheadSec(Number(e.target.value));
                }}
                className="w-full accent-[#0b3ba8]"
              />
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleSplitAtPlayhead}
                disabled={!selectedClip}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#081120] disabled:opacity-45"
              >
                <Scissors className="h-3 w-3 text-[#0b3ba8]" />
                Dividir
              </button>
              <button
                type="button"
                onClick={handleJoinNextClip}
                disabled={!selectedClip}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#081120] disabled:opacity-45"
              >
                <Plus className="h-3 w-3 text-[#0b3ba8]" />
                Encostar
              </button>
              <button
                type="button"
                onClick={handleDuplicateSelectedClip}
                disabled={!selectedClip}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#081120] disabled:opacity-45"
              >
                <Copy className="h-3 w-3 text-[#0b3ba8]" />
                Duplicar
              </button>
            </div>
          </div>

          {statusMessage && (
            <p className="rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3 py-1.5 text-xs font-medium text-[#0b3ba8]">
              {statusMessage}
            </p>
          )}
        </div>

        {/* Right Clip Inspector & Export */}
        <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-[#e4ebf5] bg-white p-4 lg:col-span-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-[#e4ebf5] pb-2">
              <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-[#081120]">
                <Film className="h-4 w-4 text-[#0b3ba8]" />
                Propriedades do Clipe
              </h3>
              {selectedClip && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRippleDeleteClip}
                    title="Excluir clipe e puxar próximos"
                    className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Excluir
                  </button>
                </div>
              )}
            </div>

            {selectedClip ? (
              <div className="max-h-[340px] space-y-3 overflow-y-auto pr-1">
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] font-semibold text-[#475569]">Início (s)</label>
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      value={selectedClip.startTimeSec}
                      onChange={(e) => updateSelectedClip({ startTimeSec: Math.max(0, Number(e.target.value) || 0) })}
                      className="mt-0.5 w-full rounded-lg border border-[#dbe6f5] px-2 py-1 font-mono-tech text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-[#475569]">Duração (s)</label>
                    <input
                      type="number"
                      step={0.1}
                      min={0.5}
                      value={selectedClip.durationSec}
                      onChange={(e) => updateSelectedClip({ durationSec: Math.max(0.5, Number(e.target.value) || 1) })}
                      className="mt-0.5 w-full rounded-lg border border-[#dbe6f5] px-2 py-1 font-mono-tech text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-[#475569]">Corte Ini (s)</label>
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      value={selectedClip.trimStartSec || 0}
                      onChange={(e) => updateSelectedClip({ trimStartSec: Math.max(0, Number(e.target.value) || 0) })}
                      className="mt-0.5 w-full rounded-lg border border-[#dbe6f5] px-2 py-1 font-mono-tech text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="flex justify-between text-[11px] font-semibold text-[#475569]">
                      <span>Velocidade</span>
                      <span className="font-mono-tech tabular-nums text-[#0b3ba8]">{selectedClip.speed}x</span>
                    </label>
                    <input
                      type="range"
                      min={0.25}
                      max={4}
                      step={0.25}
                      value={selectedClip.speed}
                      onChange={(e) => updateSelectedClip({ speed: Number(e.target.value) })}
                      className="w-full accent-[#0b3ba8]"
                    />
                  </div>
                  <div>
                    <label className="flex justify-between text-[11px] font-semibold text-[#475569]">
                      <span>Escala</span>
                      <span className="font-mono-tech tabular-nums text-[#0b3ba8]">{Math.round(selectedClip.scale * 100)}%</span>
                    </label>
                    <input
                      type="range"
                      min={20}
                      max={220}
                      value={Math.round(selectedClip.scale * 100)}
                      onChange={(e) => updateSelectedClip({ scale: Number(e.target.value) / 100 })}
                      className="w-full accent-[#0b3ba8]"
                    />
                  </div>
                </div>

                {selectedClip.track !== "audio" && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="flex justify-between text-[11px] font-semibold text-[#475569]">
                          <span>Posição X</span>
                          <span className="font-mono-tech tabular-nums">{Math.round(selectedClip.x * 100)}%</span>
                        </label>
                        <input
                          type="range"
                          min={-50}
                          max={50}
                          value={Math.round(selectedClip.x * 100)}
                          onChange={(e) => updateSelectedClip({ x: Number(e.target.value) / 100 })}
                          className="w-full accent-[#0b3ba8]"
                        />
                      </div>
                      <div>
                        <label className="flex justify-between text-[11px] font-semibold text-[#475569]">
                          <span>Posição Y</span>
                          <span className="font-mono-tech tabular-nums">{Math.round(selectedClip.y * 100)}%</span>
                        </label>
                        <input
                          type="range"
                          min={-50}
                          max={50}
                          value={Math.round(selectedClip.y * 100)}
                          onChange={(e) => updateSelectedClip({ y: Number(e.target.value) / 100 })}
                          className="w-full accent-[#0b3ba8]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-semibold text-[#475569]">Transição Entrada</label>
                        <select
                          value={selectedClip.transitionIn}
                          onChange={(e) => updateSelectedClip({ transitionIn: e.target.value as VideoTransitionType })}
                          className="mt-1 w-full rounded-lg border border-[#dbe6f5] px-2 py-1 text-xs"
                        >
                          {TRANSITIONS.map((t) => (
                            <option key={t.id} value={t.id}>{t.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-[#475569]">Transição Saída</label>
                        <select
                          value={selectedClip.transitionOut}
                          onChange={(e) => updateSelectedClip({ transitionOut: e.target.value as VideoTransitionType })}
                          className="mt-1 w-full rounded-lg border border-[#dbe6f5] px-2 py-1 text-xs"
                        >
                          {TRANSITIONS.filter((t) => t.id !== "flash").map((t) => (
                            <option key={t.id} value={t.id}>{t.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-semibold text-[#475569]">Movimento de Câmera</label>
                        <select
                          value={selectedClip.kenBurns || "none"}
                          onChange={(e) => updateSelectedClip({ kenBurns: e.target.value as VideoKenBurnsPreset })}
                          className="mt-1 w-full rounded-lg border border-[#dbe6f5] px-2 py-1 text-xs"
                        >
                          {KEN_BURNS_OPTIONS.map((kb) => (
                            <option key={kb.id} value={kb.id}>{kb.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-[#475569]">Filtro Visual</label>
                        <select
                          value={selectedClip.filterPreset}
                          onChange={(e) => updateSelectedClip({ filterPreset: e.target.value as PhotoFilterPresetId })}
                          className="mt-1 w-full rounded-lg border border-[#dbe6f5] px-2 py-1 text-xs"
                        >
                          {FILTER_OPTIONS.map((f) => (
                            <option key={f.id} value={f.id}>{f.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </>
                )}

                {(selectedClip.mediaType === "text" || selectedClip.mediaType === "subtitle") && (
                  <div className="space-y-2 rounded-xl bg-[#f8fbff] p-3">
                    <label className="text-[11px] font-semibold text-[#081120]">Conteúdo do Texto / Legenda</label>
                    <textarea
                      rows={2}
                      value={selectedClip.textContent || ""}
                      onChange={(e) => updateSelectedClip({ textContent: e.target.value })}
                      className="w-full rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={selectedClip.textStyle || "bold"}
                        onChange={(e) =>
                          updateSelectedClip({ textStyle: e.target.value as VideoTimelineClip["textStyle"] })
                        }
                        className="rounded-lg border border-[#dbe6f5] bg-white px-2 py-1 text-[11px]"
                      >
                        <option value="bold">Título Forte</option>
                        <option value="viral_yellow">Viral Amarelo</option>
                        <option value="subtitle">Legenda</option>
                        <option value="lower_third">Tarja Jornal</option>
                        <option value="neon">Neon</option>
                        <option value="badge">Etiqueta</option>
                      </select>
                      <input
                        type="color"
                        value={selectedClip.textColor || "#ffffff"}
                        onChange={(e) => updateSelectedClip({ textColor: e.target.value })}
                        className="h-7 w-full cursor-pointer rounded border-0 bg-transparent"
                      />
                      <input
                        type="number"
                        min={18}
                        max={120}
                        value={selectedClip.fontSize || 48}
                        onChange={(e) => updateSelectedClip({ fontSize: Number(e.target.value) || 44 })}
                        className="rounded-lg border border-[#dbe6f5] bg-white px-2 py-1 text-xs"
                      />
                    </div>
                  </div>
                )}

                {selectedClip.mediaType === "audio" && (
                  <div className="space-y-2 rounded-xl bg-[#f8fbff] p-3">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-[#081120]">
                        Volume ({Math.round(selectedClip.volume * 100)}%)
                      </label>
                      <button
                        type="button"
                        onClick={() => updateSelectedClip({ muted: !selectedClip.muted })}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#0b3ba8]"
                      >
                        {selectedClip.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                        {selectedClip.muted ? "Mutado" : "Ativo"}
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={150}
                      value={Math.round(selectedClip.volume * 100)}
                      onChange={(e) => updateSelectedClip({ volume: Number(e.target.value) / 100 })}
                      className="w-full accent-[#0b3ba8]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-semibold text-[#475569]">Fade In (s)</label>
                        <input
                          type="number"
                          step={0.2}
                          min={0}
                          max={6}
                          value={selectedClip.audioFadeInSec || 0}
                          onChange={(e) => updateSelectedClip({ audioFadeInSec: Math.max(0, Number(e.target.value) || 0) })}
                          className="mt-0.5 w-full rounded-lg border border-[#dbe6f5] bg-white px-2 py-1 font-mono-tech text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-[#475569]">Fade Out (s)</label>
                        <input
                          type="number"
                          step={0.2}
                          min={0}
                          max={6}
                          value={selectedClip.audioFadeOutSec || 0}
                          onChange={(e) => updateSelectedClip({ audioFadeOutSec: Math.max(0, Number(e.target.value) || 0) })}
                          className="mt-0.5 w-full rounded-lg border border-[#dbe6f5] bg-white px-2 py-1 font-mono-tech text-xs"
                        />
                      </div>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#334155]">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedClip.noiseReduction)}
                        onChange={(e) => updateSelectedClip({ noiseReduction: e.target.checked })}
                        className="accent-[#0b3ba8]"
                      />
                      Redução de ruído no áudio
                    </label>
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleAddKeyframe}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#dbe6f5] bg-[#f8fbff] py-2 text-xs font-bold text-[#0b3ba8]"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Gravar Keyframe ({selectedClip.keyframes?.length || 0})
                  </button>
                  {Boolean(selectedClip.keyframes?.length) && (
                    <button
                      type="button"
                      onClick={() => updateSelectedClip({ keyframes: [] })}
                      className="cursor-pointer rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs font-semibold text-[#475569]"
                    >
                      Limpar
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="rounded-xl bg-[#f8fbff] p-4 text-xs text-[#5b6d87]">
                Clique em qualquer bloco na linha do tempo abaixo (ou arraste horizontalmente e pelas alças laterais) para editar tempo, movimento, transições, áudio ou textos.
              </p>
            )}
          </div>

          {/* Export Box */}
          <div className="space-y-2 border-t border-[#e4ebf5] pt-3">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5b6d87]">
              Exportar Vídeo Final (.WebM)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={exportFilename}
                onChange={(e) => setExportFilename(e.target.value)}
                placeholder="nome-do-arquivo"
                className="min-w-0 flex-1 rounded-xl border border-[#dbe6f5] px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                disabled={exportProgress !== null}
                onClick={() => void handleExportVideo()}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0b3ba8] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#092f87] disabled:opacity-60"
              >
                {exportProgress !== null ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {exportProgress}%
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" />
                    Renderizar
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Multi-Track Timeline */}
      <div className="space-y-2.5 rounded-2xl border border-[#e4ebf5] bg-white p-4">
        {/* Timeline Controls Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f1f5f9] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold text-[#081120]">
              <Layers className="h-3.5 w-3.5 text-[#0b3ba8]" />
              Linha do Tempo Interativa
            </span>
            <span className="rounded-lg bg-[#f4f8fd] px-2 py-0.5 font-mono-tech text-[11px] font-semibold tabular-nums text-[#475569]">
              Duração: {formatTimecode(totalDuration)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSnapEnabled((s) => !s)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                snapEnabled
                  ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                  : "border-[#dbe6f5] bg-white text-[#475569]"
              }`}
            >
              <Magnet className="h-3 w-3" />
              Ímã {snapEnabled ? "ON" : "OFF"}
            </button>

            <button
              type="button"
              onClick={handleCloseAllGaps}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#334155] hover:border-[#0b3ba8]"
            >
              Fechar Lacunas
            </button>

            <div className="flex items-center gap-1 rounded-lg border border-[#dbe6f5] bg-[#f8fbff] px-2 py-0.5">
              <button
                type="button"
                onClick={() => setPxPerSec((z) => Math.max(24, z - 12))}
                className="cursor-pointer p-1 text-[#475569]"
              >
                <ZoomOut className="h-3 w-3" />
              </button>
              <span className="font-mono-tech text-[10px] font-bold tabular-nums text-[#081120]">
                {pxPerSec}px/s
              </span>
              <button
                type="button"
                onClick={() => setPxPerSec((z) => Math.min(140, z + 12))}
                className="cursor-pointer p-1 text-[#475569]"
              >
                <ZoomIn className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Timeline Grid: Sticky Track Headers + Scrollable Ruler/Tracks */}
        <div className="flex overflow-hidden rounded-xl border border-[#e4ebf5] bg-[#f8fbff]">
          {/* Left Sticky Track Headers */}
          <div className="w-36 shrink-0 border-r border-[#e4ebf5] bg-white sm:w-44">
            <div className="flex h-7 items-center border-b border-[#e4ebf5] px-2.5 text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
              Trilhas
            </div>
            {TRACK_CONFIG.map((tr) => (
              <div
                key={tr.id}
                className="flex h-12 items-center justify-between border-b border-[#f1f5f9] px-2.5 last:border-b-0"
              >
                <span className="truncate text-[11px] font-bold text-[#081120]">{tr.label}</span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => setLockedTracks((prev) => ({ ...prev, [tr.id]: !prev[tr.id] }))}
                    title={lockedTracks[tr.id] ? "Desbloquear trilha" : "Bloquear trilha"}
                    className="cursor-pointer p-1 text-[#64748b] hover:text-[#0b3ba8]"
                  >
                    {lockedTracks[tr.id] ? <Lock className="h-3 w-3 text-[#d97706]" /> : <Unlock className="h-3 w-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (tr.id === "video") mediaInputRef.current?.click();
                      else if (tr.id === "audio") audioInputRef.current?.click();
                      else if (tr.id === "text") handleAddTextClip("bold", "NOVO TEXTO");
                      else setShowLibraryImport(true);
                    }}
                    title="Adicionar nesta trilha"
                    className="cursor-pointer p-1 text-[#0b3ba8] hover:bg-[#dfeefd] rounded"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Right Scrollable Ruler & Clip Lanes */}
          <div className="relative flex-1 overflow-x-auto">
            <div style={{ width: `${timelineContentWidth}px` }} className="relative">
              {/* Clickable Time Ruler */}
              <div
                ref={timelineRulerRef}
                onPointerDown={(e) => scrubTimelineRuler(e.clientX)}
                className="relative h-7 cursor-pointer border-b border-[#e4ebf5] bg-white select-none"
              >
                {rulerTicks.map((sec) => (
                  <div
                    key={sec}
                    style={{ left: `${sec * pxPerSec}px` }}
                    className="absolute top-0 bottom-0 border-l border-[#cbd5e1] pl-1 font-mono-tech text-[10px] font-semibold tabular-nums text-[#64748b]"
                  >
                    {formatTimecode(sec)}
                  </div>
                ))}
              </div>

              {/* Continuous Red Playhead Line */}
              <div
                className="pointer-events-none absolute top-0 bottom-0 z-30 w-0.5 bg-red-600"
                style={{ left: `${playheadSec * pxPerSec}px` }}
              >
                <div className=" -ml-1.5 h-2.5 w-3.5 rounded-b bg-red-600" />
              </div>

              {/* Track Lanes */}
              {TRACK_CONFIG.map((tr) => {
                const trackClips = project.clips
                  .filter((c) => c.track === tr.id)
                  .sort((a, b) => a.startTimeSec - b.startTimeSec);
                const isLocked = lockedTracks[tr.id];

                return (
                  <div
                    key={tr.id}
                    className={`relative h-12 border-b border-[#e4ebf5] last:border-b-0 ${
                      isLocked ? "bg-slate-100/70" : "bg-[#f8fbff]"
                    }`}
                  >
                    {trackClips.length === 0 ? (
                      <span className="pointer-events-none block py-3.5 pl-4 text-[11px] text-[#94a3b8]">
                        Arraste ou clique em + para adicionar em {tr.label}
                      </span>
                    ) : (
                      trackClips.map((c) => {
                        const effDur = Math.max(0.4, c.durationSec / Math.max(0.25, c.speed || 1));
                        const leftPx = c.startTimeSec * pxPerSec;
                        const widthPx = Math.max(42, effDur * pxPerSec);
                        const isSelected = selectedClipId === c.id;

                        return (
                          <div
                            key={c.id}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setSelectedClipId(c.id);
                              if (isLocked) return;
                              clipDragRef.current = {
                                active: true,
                                mode: "move",
                                clipId: c.id,
                                track: tr.id,
                                startClientX: e.clientX,
                                origStart: c.startTimeSec,
                                origDuration: c.durationSec,
                                origTrimStart: c.trimStartSec || 0,
                                speed: c.speed || 1,
                              };
                            }}
                            style={{ left: `${leftPx}px`, width: `${widthPx}px` }}
                            className={`group absolute top-1.5 bottom-1.5 flex select-none items-center justify-between overflow-hidden rounded-lg border px-2 text-left text-[11px] font-bold transition-shadow ${
                              isLocked ? "cursor-not-allowed opacity-75" : "cursor-grab active:cursor-grabbing"
                            } ${isSelected ? `${tr.activeClass} ring-2 ring-[#081120]/25` : tr.chipClass}`}
                          >
                            {/* Left Trim Handle */}
                            {!isLocked && (
                              <div
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  setSelectedClipId(c.id);
                                  clipDragRef.current = {
                                    active: true,
                                    mode: "trim_left",
                                    clipId: c.id,
                                    track: tr.id,
                                    startClientX: e.clientX,
                                    origStart: c.startTimeSec,
                                    origDuration: c.durationSec,
                                    origTrimStart: c.trimStartSec || 0,
                                    speed: c.speed || 1,
                                  };
                                }}
                                title="Arrastar início do clipe"
                                className="absolute top-0 bottom-0 left-0 w-2 cursor-ew-resize bg-black/15 opacity-0 transition-opacity group-hover:opacity-100"
                              />
                            )}

                            <span className="truncate pl-1">{c.name}</span>
                            <span className="ml-1 shrink-0 font-mono-tech text-[10px] opacity-80 tabular-nums">
                              {effDur.toFixed(1)}s
                            </span>

                            {/* Right Trim Handle */}
                            {!isLocked && (
                              <div
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  setSelectedClipId(c.id);
                                  clipDragRef.current = {
                                    active: true,
                                    mode: "trim_right",
                                    clipId: c.id,
                                    track: tr.id,
                                    startClientX: e.clientX,
                                    origStart: c.startTimeSec,
                                    origDuration: c.durationSec,
                                    origTrimStart: c.trimStartSec || 0,
                                    speed: c.speed || 1,
                                  };
                                }}
                                title="Arrastar duração do clipe"
                                className="absolute top-0 right-0 bottom-0 w-2 cursor-ew-resize bg-black/15 opacity-0 transition-opacity group-hover:opacity-100"
                              />
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
