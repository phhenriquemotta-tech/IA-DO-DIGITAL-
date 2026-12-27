import type {
  VideoCaptionStyle,
  VideoProjectData,
  VideoScene,
  VideoVisualArchetype,
} from "../types/studio";

export interface VideoRenderOptions {
  captionStyle?: VideoCaptionStyle;
  letterbox?: boolean;
  filmGrain?: boolean;
  customMedia?: HTMLImageElement | HTMLVideoElement | null;
}

export function formatTimecode(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatSrtTime(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},000`;
}

export function generateSrtFromVideo(video: VideoProjectData): string {
  return video.scenes
    .map((scene, idx) => {
      return `${idx + 1}\n${formatSrtTime(scene.startTimeSec)} --> ${formatSrtTime(scene.endTimeSec)}\n${scene.onScreenText}\n${scene.narration}\n`;
    })
    .join("\n");
}

export function exportSvgAsPng(
  svgCode: string,
  viewBox: string,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const parts = (viewBox || "0 0 1024 1024").split(/\s+/).map(Number);
    const width = parts[2] || 1024;
    const height = parts[3] || 1024;
    const svgBlob = new Blob([svgCode], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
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
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => {
        URL.revokeObjectURL(url);
        if (!blob) {
          reject(new Error("Falha ao gerar PNG."));
          return;
        }
        const dlUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = dlUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(dlUrl), 3000);
        resolve();
      }, "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Não foi possível rasterizar a arte SVG."));
    };
    img.src = url;
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = (text || "").split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function getThemePalette(styleName: string, sceneAccent: string): {
  baseA: string;
  baseB: string;
  orbA: string;
  orbB: string;
  highlight: string;
} {
  const s = (styleName || "").toLowerCase();
  if (s.includes("documentário") || s.includes("netflix") || s.includes("dourado")) {
    return {
      baseA: "#07090F",
      baseB: "#181C26",
      orbA: "#F59E0B",
      orbB: sceneAccent || "#3B82F6",
      highlight: "#FDE68A",
    };
  }
  if (s.includes("neon") || s.includes("cyber")) {
    return {
      baseA: "#070316",
      baseB: "#14093B",
      orbA: "#06B6D4",
      orbB: "#A855F7",
      highlight: "#67E8F9",
    };
  }
  if (s.includes("minimalista") || s.includes("editorial") || s.includes("keynote")) {
    return {
      baseA: "#0B101B",
      baseB: "#172033",
      orbA: "#38BDF8",
      orbB: sceneAccent || "#6366F1",
      highlight: "#E2E8F0",
    };
  }
  if (s.includes("comercial") || s.includes("impacto") || s.includes("viral")) {
    return {
      baseA: "#0B0718",
      baseB: "#1F0D3D",
      orbA: "#EC4899",
      orbB: "#3B82F6",
      highlight: "#FDE047",
    };
  }
  return {
    baseA: "#040A18",
    baseB: "#0B1D42",
    orbA: sceneAccent || "#2563EB",
    orbB: "#06B6D4",
    highlight: "#7DD3FC",
  };
}

function drawCoverMedia(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement,
  w: number,
  h: number,
  zoom: number,
  panX: number,
  panY: number
): void {
  const mw =
    media instanceof HTMLVideoElement ? media.videoWidth || w : media.naturalWidth || media.width || w;
  const mh =
    media instanceof HTMLVideoElement ? media.videoHeight || h : media.naturalHeight || media.height || h;
  if (!mw || !mh) return;
  const scale = Math.max(w / mw, h / mh) * zoom;
  const dw = mw * scale;
  const dh = mh * scale;
  const dx = (w - dw) / 2 + panX;
  const dy = (h - dh) / 2 + panY;
  ctx.drawImage(media, dx, dy, dw, dh);
}

// --- 8 BESPOKE ILLUSTRATED CINEMA WORLDS ---

function drawCityScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
  t: number,
  sceneIdx: number,
  pal: ReturnType<typeof getThemePalette>
): void {
  // Dramatic twilight sky
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#050714");
  sky.addColorStop(0.55, pal.baseB);
  sky.addColorStop(1, "#0B1228");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Glowing moon / horizon sun
  const g = ctx.createRadialGradient(w * 0.68, h * 0.28, 12, w * 0.68, h * 0.28, w * 0.36);
  g.addColorStop(0, `${pal.orbA}88`);
  g.addColorStop(0.5, `${pal.orbB}33`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Sweeping searchlight beams
  ctx.save();
  for (let b = 0; b < 3; b++) {
    const angle = Math.sin(t * 0.45 + b * 2.1 + sceneIdx) * 0.38;
    const bx = w * (0.2 + b * 0.32);
    ctx.translate(bx, h * 0.85);
    ctx.rotate(angle);
    const beam = ctx.createLinearGradient(0, 0, 0, -h * 0.9);
    beam.addColorStop(0, `${pal.highlight}26`);
    beam.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-w * 0.09, -h * 0.9);
    ctx.lineTo(w * 0.09, -h * 0.9);
    ctx.lineTo(14, 0);
    ctx.closePath();
    ctx.fill();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  ctx.restore();

  // Back + front parallax skyscraper silhouettes with lit windows
  for (let layer = 0; layer < 2; layer++) {
    const count = layer === 0 ? 18 : 13;
    const drift = (p - 0.5) * (layer === 0 ? -34 : -78);
    const baseY = layer === 0 ? h * 0.72 : h * 0.86;
    for (let i = -1; i <= count; i++) {
      const seed = sceneIdx * 100 + layer * 40 + i;
      const bw = w / count + 8;
      const bh = h * (layer === 0 ? 0.22 + seededRand(seed) * 0.28 : 0.18 + seededRand(seed) * 0.36);
      const bx = i * (w / count) + drift;
      const by = baseY - bh;
      ctx.fillStyle = layer === 0 ? "#0C1226" : "#070B1A";
      ctx.fillRect(bx, by, bw, bh + h * 0.3);

      // Edge neon highlight
      ctx.fillStyle = `${layer === 0 ? pal.orbB : pal.highlight}40`;
      ctx.fillRect(bx, by, 2, bh);

      // Glowing windows
      const cols = Math.max(2, Math.floor(bw / 16));
      const rows = Math.max(2, Math.floor(bh / 18));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (seededRand(seed + r * 7 + c * 13) > 0.62) {
            ctx.fillStyle =
              seededRand(seed + r * 3 + c) > 0.78 ? `${pal.highlight}CC` : `${pal.orbA}88`;
            ctx.fillRect(bx + 6 + c * 13, by + 8 + r * 15, 5, 6);
          }
        }
      }
    }
  }

  // Wet street reflection streaks
  const street = ctx.createLinearGradient(0, h * 0.82, 0, h);
  street.addColorStop(0, "rgba(10, 14, 30, 0.2)");
  street.addColorStop(1, "rgba(5, 7, 18, 0.96)");
  ctx.fillStyle = street;
  ctx.fillRect(0, h * 0.82, w, h * 0.2);

  for (let i = 0; i < 16; i++) {
    const lx = ((seededRand(i + sceneIdx) * w + t * (90 + (i % 4) * 40)) % (w + 180)) - 90;
    const ly = h * 0.84 + (i % 5) * 9;
    ctx.fillStyle = i % 2 === 0 ? `${pal.orbA}CC` : `${pal.highlight}AA`;
    ctx.fillRect(lx, ly, 42 + (i % 3) * 28, 2.5);
  }
}

function drawSpaceScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
  t: number,
  sceneIdx: number,
  pal: ReturnType<typeof getThemePalette>
): void {
  const bg = ctx.createRadialGradient(w * 0.62, h * 0.34, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
  bg.addColorStop(0, "#191544");
  bg.addColorStop(0.5, "#09081E");
  bg.addColorStop(1, "#02030A");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Nebula clouds
  for (let i = 0; i < 3; i++) {
    const nx = w * (0.25 + i * 0.25) + Math.sin(t * 0.2 + i) * 35;
    const ny = h * (0.3 + (i % 2) * 0.18);
    const ng = ctx.createRadialGradient(nx, ny, 10, nx, ny, Math.max(w, h) * 0.42);
    ng.addColorStop(0, `${i === 1 ? pal.orbB : pal.orbA}55`);
    ng.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.arc(nx, ny, Math.max(w, h) * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deep starfield with twinkle
  for (let i = 0; i < 95; i++) {
    const s = i * 31.7 + sceneIdx * 11;
    const sx = (seededRand(s) * w + p * (8 + (i % 4) * 5)) % w;
    const sy = seededRand(s + 9) * h * 0.85;
    const sr = 0.7 + seededRand(s + 3) * 1.9;
    const alpha = 0.3 + 0.7 * (Math.sin(t * 2.4 + s) * 0.5 + 0.5);
    ctx.fillStyle = `rgba(241, 245, 249, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ringed planet
  const px = w * 0.68 - p * 26;
  const py = h * 0.34;
  const pr = Math.min(w, h) * 0.18 * (1 + p * 0.06);

  // Back ring
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-0.28);
  ctx.strokeStyle = `${pal.highlight}88`;
  ctx.lineWidth = pr * 0.12;
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 1.95, pr * 0.44, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  // Planet sphere
  const pg = ctx.createRadialGradient(-pr * 0.35, -pr * 0.3, pr * 0.1, 0, 0, pr);
  pg.addColorStop(0, pal.highlight);
  pg.addColorStop(0.55, pal.orbA);
  pg.addColorStop(1, "#07091C");
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(0, 0, pr, 0, Math.PI * 2);
  ctx.fill();

  // Front ring
  ctx.strokeStyle = `${pal.highlight}CC`;
  ctx.lineWidth = pr * 0.09;
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 1.95, pr * 0.44, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();

  // Shooting meteor streak
  const mp = (t * 0.55) % 1;
  const mx = w * (0.1 + mp * 0.85);
  const my = h * (0.08 + mp * 0.36);
  const mg = ctx.createLinearGradient(mx - 120, my - 50, mx, my);
  mg.addColorStop(0, "rgba(255,255,255,0)");
  mg.addColorStop(1, "rgba(255,255,255,0.95)");
  ctx.strokeStyle = mg;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(mx - 120, my - 50);
  ctx.lineTo(mx, my);
  ctx.stroke();
}

function drawNatureScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
  t: number,
  sceneIdx: number,
  pal: ReturnType<typeof getThemePalette>
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.78);
  sky.addColorStop(0, "#0A1328");
  sky.addColorStop(0.48, "#1E294A");
  sky.addColorStop(1, pal.orbA);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Glowing low sun
  const sunY = h * 0.46 - p * 18;
  const sg = ctx.createRadialGradient(w * 0.52, sunY, 16, w * 0.52, sunY, Math.min(w, h) * 0.45);
  sg.addColorStop(0, "#FEF3C7");
  sg.addColorStop(0.28, `${pal.highlight}CC`);
  sg.addColorStop(0.7, `${pal.orbA}44`);
  sg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(w * 0.52, sunY, Math.min(w, h) * 0.45, 0, Math.PI * 2);
  ctx.fill();

  // Flowing aurora ribbon
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = pal.orbB;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.26);
  for (let x = 0; x <= w; x += 28) {
    ctx.lineTo(x, h * 0.22 + Math.sin(x * 0.008 + t * 0.8 + sceneIdx) * 32);
  }
  ctx.lineTo(w, h * 0.36);
  ctx.lineTo(0, h * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 3 layered mountain ranges with parallax
  const colors = ["#17223B", "#0F172A", "#070B16"];
  for (let l = 0; l < 3; l++) {
    ctx.fillStyle = colors[l];
    ctx.beginPath();
    ctx.moveTo(0, h);
    const shift = (p - 0.5) * (l + 1) * -32;
    const base = h * (0.52 + l * 0.11);
    for (let x = -40; x <= w + 60; x += 48) {
      const n = Math.sin((x - shift) * 0.007 + l * 2.2 + sceneIdx) * (42 + l * 10);
      const n2 = Math.cos((x - shift) * 0.017 + l) * 20;
      ctx.lineTo(x, base + n + n2);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }
}

function drawDataScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  _p: number,
  t: number,
  sceneIdx: number,
  pal: ReturnType<typeof getThemePalette>
): void {
  ctx.fillStyle = "#040814";
  ctx.fillRect(0, 0, w, h);

  // Perspective grid
  ctx.strokeStyle = `${pal.highlight}1F`;
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Rising glowing telemetry bars on the right side
  const barCount = 14;
  for (let i = 0; i < barCount; i++) {
    const val = 0.25 + 0.65 * Math.abs(Math.sin(t * 1.4 + i * 0.55 + sceneIdx));
    const bh = h * 0.36 * val;
    const bx = w * 0.48 + i * (w * 0.034);
    const by = h * 0.58 - bh;
    const bg = ctx.createLinearGradient(0, by, 0, h * 0.58);
    bg.addColorStop(0, pal.highlight);
    bg.addColorStop(1, `${pal.orbA}22`);
    ctx.fillStyle = bg;
    ctx.fillRect(bx, by, w * 0.022, bh);
  }

  // Multi-layer glowing waveform ribbons
  for (let wv = 0; wv < 3; wv++) {
    ctx.strokeStyle = wv === 0 ? pal.highlight : wv === 1 ? pal.orbA : pal.orbB;
    ctx.lineWidth = wv === 0 ? 3 : 2;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 12) {
      const y =
        h * 0.42 +
        Math.sin(x * 0.01 + t * (1.8 + wv * 0.4) + wv * 1.5) * (38 + wv * 14) +
        Math.cos(x * 0.022 - t) * 16;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawStudioOrStageScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
  t: number,
  isStage: boolean,
  pal: ReturnType<typeof getThemePalette>
): void {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, isStage ? "#140A18" : "#070B16");
  bg.addColorStop(0.65, isStage ? "#1D1028" : "#0E182E");
  bg.addColorStop(1, "#05070E");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Volumetric spotlights descending from ceiling
  const spots = isStage ? 4 : 3;
  for (let i = 0; i < spots; i++) {
    const sx = w * ((i + 0.5) / spots);
    const sway = Math.sin(t * 0.6 + i * 1.7) * w * 0.09;
    const beam = ctx.createLinearGradient(sx, 0, sx + sway, h * 0.78);
    beam.addColorStop(0, `${i % 2 === 0 ? pal.highlight : pal.orbA}55`);
    beam.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(sx - 18, 0);
    ctx.lineTo(sx + sway - w * 0.14, h * 0.85);
    ctx.lineTo(sx + sway + w * 0.14, h * 0.85);
    ctx.lineTo(sx + 18, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Glossy stage floor reflection ellipse
  const fg = ctx.createRadialGradient(w * 0.5, h * 0.72, 18, w * 0.5, h * 0.72, w * 0.42 * (1 + p * 0.06));
  fg.addColorStop(0, `${pal.highlight}44`);
  fg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.72, w * 0.42, h * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Backlit hero pedestal or circular ring
  ctx.strokeStyle = `${pal.highlight}88`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.4, Math.min(w, h) * (isStage ? 0.18 : 0.15) * (1 + p * 0.06), 0, Math.PI * 2);
  ctx.stroke();
}

function drawProductOrAbstractScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
  t: number,
  isProduct: boolean,
  sceneIdx: number,
  pal: ReturnType<typeof getThemePalette>
): void {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, pal.baseA);
  bg.addColorStop(0.55, pal.baseB);
  bg.addColorStop(1, pal.baseA);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Flowing silk aurora waves
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.globalAlpha = 0.24;
    const wg = ctx.createLinearGradient(0, h * 0.15, w, h * 0.75);
    wg.addColorStop(0, pal.orbA);
    wg.addColorStop(1, i % 2 === 0 ? pal.orbB : pal.highlight);
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 32) {
      const y = h * (0.28 + i * 0.08) + Math.sin(x * 0.006 + t * (0.7 + i * 0.2) + sceneIdx) * 48;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if (isProduct) {
    // Sleek glowing podium + floating glass prism cube
    const cx = w * 0.66;
    const cy = h * 0.42 + Math.sin(t * 1.4) * 8;
    const pg = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.min(w, h) * 0.28);
    pg.addColorStop(0, `${pal.highlight}99`);
    pg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(w, h) * 0.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.35 + p * 0.4);
    const sz = Math.min(w, h) * 0.16;
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.strokeStyle = `${pal.highlight}DD`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-sz / 2, -sz / 2, sz, sz, 18);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function drawVideoFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  video: VideoProjectData,
  scene: VideoScene,
  sceneProgress: number,
  globalTimeSec: number,
  opts: VideoRenderOptions = {}
): void {
  const palette = getThemePalette(video.visualStyle, scene.accentHex || "#2563EB");
  const p = Math.max(0, Math.min(1, sceneProgress));
  const captionStyle: VideoCaptionStyle = opts.captionStyle ?? video.captionStyle ?? "viral";
  const letterbox = opts.letterbox ?? video.letterbox ?? false;
  const filmGrain = opts.filmGrain ?? video.filmGrain ?? true;

  // Transition envelope
  const enterT = easeOutCubic(Math.min(1, p / 0.14));
  const exitT = easeOutCubic(Math.min(1, (1 - p) / 0.1));
  const sceneAlpha = Math.min(enterT, exitT);
  const transition = scene.transitionStyle ?? "fade";

  // Ken Burns camera drift
  const camLower = (scene.cameraMovement || "").toLowerCase();
  const panX = camLower.includes("pan")
    ? (p - 0.5) * w * 0.1
    : Math.sin(globalTimeSec * 0.35 + scene.index) * w * 0.03;
  const panY = camLower.includes("dolly") || camLower.includes("zoom")
    ? (0.5 - p) * h * 0.06
    : Math.cos(globalTimeSec * 0.25 + scene.index) * h * 0.02;
  const zoomFactor = transition === "zoom" ? 1.12 - enterT * 0.1 + p * 0.06 : 1 + p * 0.07;

  // 1. Background layer: Real uploaded image/video OR bespoke illustrated cinema world
  const custom = opts.customMedia;
  const isMediaReady =
    custom &&
    ((custom instanceof HTMLImageElement && custom.complete && custom.naturalWidth > 0) ||
      (custom instanceof HTMLVideoElement && custom.readyState >= 2));

  if (isMediaReady && custom) {
    ctx.fillStyle = "#04060D";
    ctx.fillRect(0, 0, w, h);
    drawCoverMedia(ctx, custom, w, h, zoomFactor, panX, panY);
  } else {
    const archetype: VideoVisualArchetype =
      scene.visualArchetype ??
      (["city", "space", "studio", "nature", "data", "stage", "product", "abstract"][
        (scene.index - 1) % 8
      ] as VideoVisualArchetype);

    switch (archetype) {
      case "city":
        drawCityScene(ctx, w, h, p, globalTimeSec, scene.index, palette);
        break;
      case "space":
        drawSpaceScene(ctx, w, h, p, globalTimeSec, scene.index, palette);
        break;
      case "nature":
        drawNatureScene(ctx, w, h, p, globalTimeSec, scene.index, palette);
        break;
      case "data":
        drawDataScene(ctx, w, h, p, globalTimeSec, scene.index, palette);
        break;
      case "stage":
        drawStudioOrStageScene(ctx, w, h, p, globalTimeSec, true, palette);
        break;
      case "studio":
        drawStudioOrStageScene(ctx, w, h, p, globalTimeSec, false, palette);
        break;
      case "product":
        drawProductOrAbstractScene(ctx, w, h, p, globalTimeSec, true, scene.index, palette);
        break;
      default:
        drawProductOrAbstractScene(ctx, w, h, p, globalTimeSec, false, scene.index, palette);
    }
  }

  // 2. Subtle atmospheric bokeh dust
  ctx.save();
  for (let i = 0; i < 20; i++) {
    const seed = i * 97.31 + scene.index * 19.7;
    const px = (((seededRand(seed) * w + globalTimeSec * (10 + (i % 5) * 4)) % (w + 40)) - 20);
    const py = (((seededRand(seed + 4) * h - globalTimeSec * (6 + (i % 4) * 3)) % (h + 40) + (h + 40)) % (h + 40)) - 20;
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.12 + 0.18 * Math.sin(globalTimeSec * 2 + seed)).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(px, py, 1.2 + (i % 3) * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 3. Soft vignette & bottom cinema scrim
  const scrim = ctx.createLinearGradient(0, h * 0.34, 0, h);
  scrim.addColorStop(0, "rgba(4, 8, 20, 0)");
  scrim.addColorStop(0.55, "rgba(4, 8, 20, 0.56)");
  scrim.addColorStop(1, "rgba(4, 8, 20, 0.92)");
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);

  // 4. Optional Film Grain texture
  if (filmGrain) {
    ctx.save();
    ctx.globalAlpha = 0.045;
    for (let i = 0; i < 90; i++) {
      const gx = seededRand(i + globalTimeSec * 12) * w;
      const gy = seededRand(i * 3.1 + globalTimeSec * 17) * h;
      ctx.fillStyle = i % 2 === 0 ? "#FFFFFF" : "#000000";
      ctx.fillRect(gx, gy, 2, 2);
    }
    ctx.restore();
  }

  // 5. Optional 2.39:1 Cinema Letterbox Bars
  const pad = Math.round(w * 0.06);
  const lbH = letterbox ? Math.round(h * 0.095) : 0;
  if (letterbox) {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, lbH);
    ctx.fillRect(0, h - lbH, w, lbH);
  }

  // 6. Subtle top HUD
  const hudY = letterbox ? lbH * 0.62 : Math.round(h * 0.045);
  ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
  const metaFont = Math.max(10, Math.round(h * 0.022));
  ctx.font = `700 ${metaFont}px "JetBrains Mono", monospace`;
  ctx.fillText(
    `CENA ${String(scene.index).padStart(2, "0")}/${String(video.scenes.length).padStart(2, "0")}  ·  ${(scene.cameraMovement || "CINEMA").toUpperCase()}${isMediaReady ? "  ·  MÍDIA REAL" : ""}`,
    pad,
    hudY
  );
  const tcText = `${formatTimecode(globalTimeSec)} / ${formatTimecode(video.totalDurationSeconds)}`;
  ctx.fillText(tcText, w - pad - ctx.measureText(tcText).width, hudY);

  // 7. Caption Typography Styles
  const slideOffset = (1 - enterT) * 24;
  ctx.save();
  ctx.globalAlpha = Math.max(0.08, sceneAlpha);

  if (captionStyle === "viral") {
    // High-energy Reels / MrBeast / CapCut word-by-word highlight centered in lower third
    const words = (scene.onScreenText || "").split(/\s+/).filter(Boolean);
    const activeIdx = Math.min(words.length - 1, Math.floor(p * words.length * 1.15));
    const fontSize = Math.max(24, Math.round(Math.min(w, h) * 0.082));
    ctx.font = `900 ${fontSize}px "Manrope", sans-serif`;
    ctx.textAlign = "center";
    const lineWords = words.slice(0, 8);
    const fullText = lineWords.join(" ").toUpperCase();
    const lines = wrapCanvasText(ctx, fullText, w - pad * 2);
    let cy = h * (letterbox ? 0.72 : 0.73) + slideOffset - ((lines.length - 1) * fontSize * 0.55);

    let wordCursor = 0;
    for (const line of lines.slice(0, 3)) {
      const tokens = line.split(" ");
      const totalW = ctx.measureText(line).width;
      let wx = w / 2 - totalW / 2;
      for (const tok of tokens) {
        const tw = ctx.measureText(tok + " ").width;
        const isHot = wordCursor === activeIdx;
        if (isHot) {
          ctx.fillStyle = "#FACC15";
          ctx.beginPath();
          ctx.roundRect(wx - 6, cy - fontSize * 0.88, tw - 2, fontSize * 1.08, 8);
          ctx.fill();
        }
        ctx.textAlign = "left";
        ctx.lineWidth = Math.max(3, fontSize * 0.11);
        ctx.strokeStyle = isHot ? "rgba(0,0,0,0.25)" : "rgba(0,0,0,0.85)";
        ctx.strokeText(tok, wx, cy);
        ctx.fillStyle = isHot ? "#0F172A" : "#FFFFFF";
        ctx.fillText(tok, wx, cy);
        wx += tw;
        wordCursor++;
      }
      cy += fontSize * 1.18;
    }
    ctx.textAlign = "left";
  } else if (captionStyle === "cinema") {
    // Elegant centered movie subtitle + subtle act label
    ctx.textAlign = "center";
    ctx.fillStyle = palette.highlight;
    ctx.font = `700 ${Math.max(11, Math.round(h * 0.024))}px "JetBrains Mono", monospace`;
    ctx.fillText(scene.actTitle.toUpperCase(), w / 2, h * 0.64 + slideOffset * 0.5);

    ctx.shadowColor = "rgba(0,0,0,0.75)";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#FFFFFF";
    const mainSize = Math.max(22, Math.round(Math.min(w, h) * 0.064));
    ctx.font = `700 ${mainSize}px "Manrope", sans-serif`;
    const mLines = wrapCanvasText(ctx, scene.onScreenText, w - pad * 3).slice(0, 2);
    let cy = h * 0.72 + slideOffset;
    for (const l of mLines) {
      ctx.fillText(l, w / 2, cy);
      cy += mainSize * 1.16;
    }
    ctx.shadowBlur = 0;

    ctx.fillStyle = "rgba(241, 245, 249, 0.9)";
    const sSize = Math.max(12, Math.round(Math.min(w, h) * 0.027));
    ctx.font = `400 ${sSize}px "DM Sans", sans-serif`;
    const nLines = wrapCanvasText(ctx, scene.narration, w - pad * 3).slice(0, 2);
    for (const l of nLines) {
      ctx.fillText(l, w / 2, Math.min(h - lbH - 22, cy + 6));
      cy += sSize * 1.3;
    }
    ctx.textAlign = "left";
  } else {
    // Kinetic / Minimal left-aligned keynote style
    const actY = h * (letterbox ? 0.54 : 0.56) + slideOffset * 0.5;
    ctx.fillStyle = palette.highlight;
    ctx.fillRect(pad, actY - 12, 28, 3);
    ctx.font = `700 ${Math.max(12, Math.round(h * 0.026))}px "DM Sans", sans-serif`;
    ctx.fillText(scene.actTitle.toUpperCase(), pad + 38, actY - 6);

    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = captionStyle === "minimal" ? 0 : 18;
    ctx.fillStyle = "#FFFFFF";
    const mainSize = Math.max(24, Math.round(Math.min(w, h) * 0.07));
    ctx.font = `800 ${mainSize}px "Manrope", sans-serif`;
    const mainLines = wrapCanvasText(ctx, scene.onScreenText, w - pad * 2 - 40);
    let y = h * (letterbox ? 0.63 : 0.65) + slideOffset;
    for (const line of mainLines.slice(0, 2)) {
      ctx.fillText(line, pad, y);
      y += mainSize * 1.12;
    }
    ctx.shadowBlur = 0;

    if (captionStyle === "kinetic") {
      const subSize = Math.max(12, Math.round(Math.min(w, h) * 0.027));
      ctx.font = `400 ${subSize}px "DM Sans", sans-serif`;
      const narLines = wrapCanvasText(ctx, scene.narration, w - pad * 2 - 40).slice(0, 2);
      if (narLines.length > 0) {
        const subY = Math.min(h - lbH - 28, y + 8);
        const boxH = narLines.length * (subSize * 1.38) + 14;
        const boxW = Math.min(w - pad * 2, Math.max(...narLines.map((l) => ctx.measureText(l).width)) + 30);
        ctx.fillStyle = "rgba(15, 23, 42, 0.62)";
        ctx.beginPath();
        ctx.roundRect(pad, subY - subSize - 4, boxW, boxH, 10);
        ctx.fill();
        ctx.fillStyle = "rgba(241, 245, 249, 0.94)";
        let ly = subY;
        for (const line of narLines) {
          ctx.fillText(line, pad + 15, ly);
          ly += subSize * 1.38;
        }
      }
    }
  }
  ctx.restore();

  // 8. Equalizer bottom right (when no letterbox blocks it)
  if (!letterbox) {
    const barCount = 10;
    const eqBaseX = w - pad - barCount * 7;
    const eqBaseY = h - 20;
    for (let i = 0; i < barCount; i++) {
      const wave =
        Math.abs(Math.sin(globalTimeSec * 4.2 + i * 0.7)) * 0.65 +
        Math.abs(Math.cos(globalTimeSec * 2.5 - i * 0.45)) * 0.35;
      const bh = 4 + wave * 20;
      ctx.fillStyle = `${palette.highlight}CC`;
      ctx.fillRect(eqBaseX + i * 7, eqBaseY - bh, 4, bh);
    }
  }

  // 9. Scene Cut Transition FX
  if (p < 0.06) {
    const tNorm = 1 - p / 0.06;
    if (transition === "wipe") {
      ctx.fillStyle = `${palette.orbA}`;
      ctx.fillRect(0, 0, w * tNorm, h);
    } else if (transition === "flash") {
      ctx.fillStyle = `rgba(255, 255, 255, ${(tNorm * 0.55).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = `rgba(0, 0, 0, ${(tNorm * 0.45).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  // 10. Progress Bar + Chapter Ticks
  const trackH = 5;
  const progress = Math.min(1, Math.max(0, globalTimeSec / Math.max(1, video.totalDurationSeconds)));
  ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
  ctx.fillRect(0, h - trackH, w, trackH);
  const pg = ctx.createLinearGradient(0, 0, w * progress, 0);
  pg.addColorStop(0, palette.orbA);
  pg.addColorStop(1, palette.highlight);
  ctx.fillStyle = pg;
  ctx.fillRect(0, h - trackH, w * progress, trackH);
  ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
  for (const s of video.scenes) {
    const tx = (s.startTimeSec / Math.max(1, video.totalDurationSeconds)) * w;
    if (tx > 4) ctx.fillRect(tx, h - trackH - 3, 1.5, trackH + 3);
  }
}

export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels || 1);
  const sampleRate = buffer.sampleRate || 44100;
  const numFrames = buffer.length;
  const dataSize = numFrames * numChannels * 2;
  const arrayBuf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuf);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = buffer.getChannelData(ch)[i] ?? 0;
      const clamped = Math.max(-1, Math.min(1, sample));
      view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuf], { type: "audio/wav" });
}

