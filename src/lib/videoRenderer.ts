import type {
  VideoEditorProjectData,
  VideoResolutionId,
  VideoTimelineClip,
} from "../types/studio";

export interface EditorMediaPool {
  images: Map<string, HTMLImageElement>;
  videos: Map<string, HTMLVideoElement>;
  audios: Map<string, AudioBuffer>;
}

export function getResolutionDimensions(
  aspectRatio: "16:9" | "9:16" | "1:1",
  resolution: VideoResolutionId
): { w: number; h: number } {
  const mult = resolution === "4k" ? 2 : resolution === "1080p" ? 1 : 0.6667;
  if (aspectRatio === "9:16") {
    return {
      w: Math.round(1080 * mult),
      h: Math.round(1920 * mult),
    };
  }
  if (aspectRatio === "1:1") {
    return {
      w: Math.round(1080 * mult),
      h: Math.round(1080 * mult),
    };
  }
  return {
    w: Math.round(1920 * mult),
    h: Math.round(1080 * mult),
  };
}

export function computeTimelineDuration(clips: VideoTimelineClip[]): number {
  let maxEnd = 5;
  for (const c of clips) {
    const effDur = Math.max(0.4, c.durationSec / Math.max(0.25, c.speed || 1));
    const end = c.startTimeSec + effDur;
    if (end > maxEnd) maxEnd = end;
  }
  return maxEnd;
}

function getClipCssFilter(preset: VideoTimelineClip["filterPreset"]): string {
  switch (preset) {
    case "retrato":
      return "brightness(1.06) contrast(1.06) saturate(1.08)";
    case "cinematografico":
      return "contrast(1.2) saturate(0.88) sepia(0.12)";
    case "vintage":
      return "sepia(0.38) contrast(0.95) saturate(0.8)";
    case "pb":
      return "grayscale(1) contrast(1.22)";
    case "hdr":
      return "contrast(1.24) saturate(1.25)";
    case "paisagem":
      return "saturate(1.2) contrast(1.1) brightness(1.04)";
    case "retro":
      return "sepia(0.25) hue-rotate(-10deg) contrast(1.12)";
    case "moderno":
      return "contrast(1.14) saturate(1.1) brightness(1.03)";
    default:
      return "none";
  }
}

function interpolateKeyframes(
  clip: VideoTimelineClip,
  localTimeSec: number
): { opacity: number; scale: number; x: number; y: number } {
  const base = {
    opacity: clip.opacity ?? 1,
    scale: clip.scale ?? 1,
    x: clip.x ?? 0,
    y: clip.y ?? 0,
  };
  const kfs = clip.keyframes;
  if (!kfs || kfs.length === 0) return base;
  const sorted = [...kfs].sort((a, b) => a.timeOffsetSec - b.timeOffsetSec);
  if (localTimeSec <= sorted[0].timeOffsetSec) return sorted[0];
  if (localTimeSec >= sorted[sorted.length - 1].timeOffsetSec) {
    return sorted[sorted.length - 1];
  }
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (localTimeSec >= a.timeOffsetSec && localTimeSec <= b.timeOffsetSec) {
      const span = Math.max(0.001, b.timeOffsetSec - a.timeOffsetSec);
      const t = (localTimeSec - a.timeOffsetSec) / span;
      return {
        opacity: a.opacity + (b.opacity - a.opacity) * t,
        scale: a.scale + (b.scale - a.scale) * t,
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      };
    }
  }
  return base;
}

export async function renderEditorFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  project: VideoEditorProjectData,
  timeSec: number,
  pool: EditorMediaPool
): Promise<void> {
  ctx.fillStyle = project.backgroundColor || "#081120";
  ctx.fillRect(0, 0, w, h);

  const active = project.clips
    .filter((c) => {
      const effDur = Math.max(0.4, c.durationSec / Math.max(0.25, c.speed || 1));
      return timeSec >= c.startTimeSec && timeSec <= c.startTimeSec + effDur;
    })
    .sort((a, b) => {
      const order = { video: 0, overlay: 1, text: 2, audio: 3 };
      return order[a.track] - order[b.track];
    });

  for (const clip of active) {
    if (clip.track === "audio") continue;
    const effDur = Math.max(0.4, clip.durationSec / Math.max(0.25, clip.speed || 1));
    const localTime = timeSec - clip.startTimeSec;
    const p = Math.max(0, Math.min(1, localTime / effDur));

    const kf = interpolateKeyframes(clip, localTime);
    let alpha = kf.opacity;
    let transScale = 1;
    let clipOffsetX = 0;
    let clipOffsetY = 0;

    // Ken Burns automatic camera motion
    let kbScale = 1;
    let kbOffsetX = 0;
    if (clip.kenBurns === "zoom_in") {
      kbScale = 1 + p * 0.16;
    } else if (clip.kenBurns === "zoom_out") {
      kbScale = 1.16 - p * 0.16;
    } else if (clip.kenBurns === "pan_left") {
      kbScale = 1.14;
      kbOffsetX = (0.045 - p * 0.09) * w;
    } else if (clip.kenBurns === "pan_right") {
      kbScale = 1.14;
      kbOffsetX = (-0.045 + p * 0.09) * w;
    }

    if (clip.transitionIn === "fade" && localTime < 0.45) {
      alpha *= localTime / 0.45;
    } else if (clip.transitionIn === "zoom" && localTime < 0.45) {
      transScale = 1.16 - (localTime / 0.45) * 0.16;
    } else if (clip.transitionIn === "wipe" && localTime < 0.4) {
      clipOffsetX = -w * (1 - localTime / 0.4);
    } else if (clip.transitionIn === "slide_left" && localTime < 0.4) {
      clipOffsetX = w * (1 - localTime / 0.4);
    } else if (clip.transitionIn === "slide_up" && localTime < 0.4) {
      clipOffsetY = h * 0.35 * (1 - localTime / 0.4);
      alpha *= Math.min(1, localTime / 0.25);
    }

    const rem = effDur - localTime;
    if (clip.transitionOut === "fade" && rem < 0.45) {
      alpha *= Math.max(0, rem / 0.45);
    } else if (clip.transitionOut === "zoom" && rem < 0.45) {
      transScale *= 1 + (1 - Math.max(0, rem / 0.45)) * 0.14;
      alpha *= Math.max(0, rem / 0.45);
    } else if (clip.transitionOut === "wipe" && rem < 0.4) {
      clipOffsetX += w * (1 - Math.max(0, rem / 0.4));
    } else if (clip.transitionOut === "slide_left" && rem < 0.4) {
      clipOffsetX -= w * (1 - Math.max(0, rem / 0.4));
    } else if (clip.transitionOut === "slide_up" && rem < 0.4) {
      clipOffsetY -= h * 0.25 * (1 - Math.max(0, rem / 0.4));
      alpha *= Math.max(0, rem / 0.35);
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.filter = getClipCssFilter(clip.filterPreset);

    if (clip.mediaType === "image" && clip.srcDataUrl) {
      const img = pool.images.get(clip.srcDataUrl);
      if (img && img.complete && img.naturalWidth > 0) {
        const iw = img.naturalWidth;
        const ih = img.naturalHeight;
        const fit = clip.track === "overlay" ? Math.min((w * 0.42) / iw, (h * 0.42) / ih) : Math.max(w / iw, h / ih);
        const finalScale = fit * kf.scale * transScale * kbScale;
        const dw = iw * finalScale;
        const dh = ih * finalScale;
        const dx = w / 2 - dw / 2 + kf.x * w + clipOffsetX + kbOffsetX;
        const dy = h / 2 - dh / 2 + kf.y * h + clipOffsetY;
        ctx.drawImage(img, dx, dy, dw, dh);
      }
    } else if (clip.mediaType === "video" && clip.srcDataUrl) {
      const vid = pool.videos.get(clip.srcDataUrl);
      if (vid && vid.readyState >= 2) {
        const vw = vid.videoWidth || w;
        const vh = vid.videoHeight || h;
        const fit = Math.max(w / vw, h / vh) * kf.scale * transScale * kbScale;
        const dw = vw * fit;
        const dh = vh * fit;
        const dx = w / 2 - dw / 2 + kf.x * w + clipOffsetX + kbOffsetX;
        const dy = h / 2 - dh / 2 + kf.y * h + clipOffsetY;
        ctx.drawImage(vid, dx, dy, dw, dh);
      }
    } else if (clip.mediaType === "text" || clip.mediaType === "subtitle") {
      ctx.filter = "none";
      const text = (clip.textContent || clip.name || "").trim();
      const fSize = Math.max(20, Math.round((clip.fontSize || 48) * (w / 1280)));
      const fFamily = clip.fontFamily || "Manrope, sans-serif";
      ctx.font = `800 ${fSize}px ${fFamily}`;
      ctx.textBaseline = "middle";
      const lines = text.split("\n");
      const lineH = fSize * 1.2;
      const maxTW = Math.max(80, ...lines.map((l) => ctx.measureText(l).width));

      if (clip.textStyle === "lower_third") {
        ctx.textAlign = "left";
        const bx = w * 0.06 + kf.x * w + clipOffsetX;
        const by = h * 0.8 + kf.y * h + clipOffsetY;
        ctx.fillStyle = clip.textBgColor || "rgba(8, 17, 32, 0.84)";
        ctx.beginPath();
        ctx.roundRect(bx, by - (lines.length * lineH) / 2 - 14, maxTW + 54, lines.length * lineH + 28, 10);
        ctx.fill();
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(bx, by - (lines.length * lineH) / 2 - 14, 8, lines.length * lineH + 28);
        ctx.fillStyle = clip.textColor || "#ffffff";
        const startY = by - ((lines.length - 1) * lineH) / 2;
        lines.forEach((line, idx) => ctx.fillText(line, bx + 24, startY + idx * lineH));
      } else {
        ctx.textAlign = "center";
        const cx = w / 2 + kf.x * w + clipOffsetX;
        const cy =
          clip.mediaType === "subtitle" || clip.textStyle === "subtitle" || clip.textStyle === "viral_yellow"
            ? h * 0.84 + kf.y * h + clipOffsetY
            : h * 0.5 + kf.y * h + clipOffsetY;

        if (clip.textStyle === "viral_yellow") {
          ctx.lineJoin = "round";
          ctx.lineWidth = Math.max(5, Math.round(fSize * 0.16));
          ctx.strokeStyle = "#081120";
          ctx.shadowColor = "rgba(0,0,0,0.65)";
          ctx.shadowBlur = 12;
          ctx.fillStyle = "#fde047";
          const startY = cy - ((lines.length - 1) * lineH) / 2;
          lines.forEach((line, idx) => {
            const up = line.toUpperCase();
            ctx.strokeText(up, cx, startY + idx * lineH);
            ctx.fillText(up, cx, startY + idx * lineH);
          });
          ctx.shadowBlur = 0;
        } else {
          if (clip.textStyle !== "neon") {
            const radius = clip.textStyle === "badge" ? 999 : 12;
            ctx.fillStyle = clip.textBgColor || "rgba(8, 17, 32, 0.76)";
            ctx.beginPath();
            ctx.roundRect(
              cx - maxTW / 2 - 24,
              cy - (lines.length * lineH) / 2 - 12,
              maxTW + 48,
              lines.length * lineH + 24,
              radius
            );
            ctx.fill();
          } else {
            ctx.shadowColor = "#38bdf8";
            ctx.shadowBlur = 20;
          }
          ctx.fillStyle = clip.textColor || "#ffffff";
          const startY = cy - ((lines.length - 1) * lineH) / 2;
          lines.forEach((line, idx) => {
            ctx.fillText(line, cx, startY + idx * lineH);
          });
          ctx.shadowBlur = 0;
        }
      }
    }

    if (clip.transitionIn === "flash" && p < 0.08) {
      ctx.fillStyle = `rgba(255,255,255,${(1 - p / 0.08) * 0.65})`;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }
}

export async function exportTimelineToWebm(
  project: VideoEditorProjectData,
  pool: EditorMediaPool,
  onProgress: (pct: number) => void
): Promise<Blob> {
  const { w, h } = getResolutionDimensions(project.aspectRatio, project.resolution);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D indisponível neste navegador.");

  const totalDur = Math.min(180, Math.max(2, computeTimelineDuration(project.clips)));
  const fps = project.fps || 30;

  // Audio mixdown via AudioContext + MediaStreamDestination
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  const audioCtx = AudioCtx ? new AudioCtx() : null;
  const dest = audioCtx ? audioCtx.createMediaStreamDestination() : null;
  const scheduledSources: AudioBufferSourceNode[] = [];

  if (audioCtx && dest) {
    const audioClips = project.clips.filter((c) => !c.muted && (c.mediaType === "audio") && c.srcDataUrl);
    for (const clip of audioClips) {
      const buf = clip.srcDataUrl ? pool.audios.get(clip.srcDataUrl) : undefined;
      if (!buf) continue;
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = Math.max(0.25, Math.min(4, clip.speed || 1));
      const gain = audioCtx.createGain();
      const targetVol = Math.max(0, Math.min(1.5, clip.volume ?? 1));
      const effDur = Math.max(0.2, clip.durationSec / Math.max(0.25, clip.speed || 1));
      const t0 = audioCtx.currentTime + clip.startTimeSec;
      const tEnd = t0 + effDur;
      const fadeIn = Math.min(effDur * 0.45, Math.max(0, clip.audioFadeInSec || 0));
      const fadeOut = Math.min(effDur * 0.45, Math.max(0, clip.audioFadeOutSec || 0));

      if (fadeIn > 0.02) {
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(targetVol, t0 + fadeIn);
      } else {
        gain.gain.setValueAtTime(targetVol, t0);
      }
      if (fadeOut > 0.02) {
        gain.gain.setValueAtTime(targetVol, Math.max(t0 + fadeIn, tEnd - fadeOut));
        gain.gain.linearRampToValueAtTime(0.001, tEnd);
      }

      if (clip.noiseReduction) {
        const hp = audioCtx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 110;
        const comp = audioCtx.createDynamicsCompressor();
        src.connect(hp);
        hp.connect(comp);
        comp.connect(gain);
      } else {
        src.connect(gain);
      }

      gain.connect(dest);
      src.start(t0, clip.trimStartSec || 0, effDur);
      scheduledSources.push(src);
    }
  }

  const videoStream = canvas.captureStream(fps);
  if (dest) {
    for (const track of dest.stream.getAudioTracks()) {
      videoStream.addTrack(track);
    }
  }

  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
    ? "video/webm;codecs=vp9,opus"
    : MediaRecorder.isTypeSupported("video/webm;codecs=vp8")
    ? "video/webm;codecs=vp8"
    : "video/webm";

  const recorder = new MediaRecorder(videoStream, {
    mimeType,
    videoBitsPerSecond: project.resolution === "4k" ? 12_000_000 : project.resolution === "1080p" ? 6_000_000 : 3_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  return await new Promise<Blob>((resolve, reject) => {
    recorder.onerror = () => reject(new Error("Falha durante a renderização do vídeo."));
    recorder.onstop = () => {
      scheduledSources.forEach((s) => {
        try {
          s.stop();
        } catch {
          // ignore
        }
      });
      audioCtx?.close().catch(() => undefined);
      resolve(new Blob(chunks, { type: "video/webm" }));
    };

    recorder.start(250);
    const startMs = performance.now();

    const tick = async () => {
      const elapsedSec = (performance.now() - startMs) / 1000;
      if (elapsedSec >= totalDur) {
        onProgress(100);
        recorder.stop();
        return;
      }
      onProgress(Math.min(99, Math.round((elapsedSec / totalDur) * 100)));

      // Seek any active HTMLVideoElements smoothly
      for (const clip of project.clips) {
        if (clip.mediaType === "video" && clip.srcDataUrl) {
          const vid = pool.videos.get(clip.srcDataUrl);
          if (vid && elapsedSec >= clip.startTimeSec) {
            const targetTime = (clip.trimStartSec || 0) + (elapsedSec - clip.startTimeSec) * (clip.speed || 1);
            if (Math.abs(vid.currentTime - targetTime) > 0.3) {
              vid.currentTime = Math.min(vid.duration || targetTime, targetTime);
            }
          }
        }
      }

      await renderEditorFrame(ctx, w, h, project, elapsedSec, pool);
      window.setTimeout(tick, Math.round(1000 / fps));
    };

    void tick();
  });
}
