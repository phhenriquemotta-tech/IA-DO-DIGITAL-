import type {
  PhotoAdjustments,
  PhotoFilterPresetId,
  PhotoLayer,
  PhotoProjectData,
} from "../types/studio";

export function createDefaultAdjustments(): PhotoAdjustments {
  return {
    brightness: 0,
    contrast: 0,
    exposure: 0,
    saturation: 0,
    temperature: 0,
    hue: 0,
    sharpness: 0,
    shadows: 0,
    highlights: 0,
    curvesContrast: 0,
    levelsBlack: 0,
    levelsWhite: 255,
    colorBalanceR: 0,
    colorBalanceG: 0,
    colorBalanceB: 0,
    blur: 0,
    vignette: 0,
    grain: 0,
    lightGlow: 0,
    textureOverlay: "none",
    preset: "original",
  };
}

export function getPresetAdjustments(preset: PhotoFilterPresetId): Partial<PhotoAdjustments> {
  switch (preset) {
    case "retrato":
      return { brightness: 6, contrast: 8, saturation: 8, temperature: 10, shadows: 14, sharpness: 15, vignette: 18 };
    case "cinematografico":
      return { contrast: 22, saturation: -10, temperature: -12, shadows: -12, highlights: -10, colorBalanceB: 10, vignette: 35 };
    case "vintage":
      return { contrast: -8, saturation: -25, temperature: 24, grain: 22, vignette: 28, colorBalanceR: 12, colorBalanceG: 4 };
    case "pb":
      return { saturation: -100, contrast: 26, highlights: 12, shadows: -12, sharpness: 18 };
    case "hdr":
      return { contrast: 28, saturation: 24, shadows: 24, highlights: -18, sharpness: 35, curvesContrast: 16 };
    case "paisagem":
      return { brightness: 5, contrast: 14, saturation: 22, temperature: 6, sharpness: 24, highlights: -8 };
    case "retro":
      return { contrast: 12, saturation: -14, temperature: 18, colorBalanceR: 14, colorBalanceB: -12, grain: 18 };
    case "moderno":
      return { contrast: 16, exposure: 6, saturation: 10, temperature: -8, sharpness: 20, curvesContrast: 12 };
    default:
      return createDefaultAdjustments();
  }
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

export function applyPixelAdjustments(
  canvas: HTMLCanvasElement,
  adj: PhotoAdjustments
): HTMLCanvasElement {
  const w = canvas.width;
  const h = canvas.height;
  if (!w || !h) return canvas;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;

  const needsPixelPass =
    adj.brightness !== 0 ||
    adj.contrast !== 0 ||
    adj.exposure !== 0 ||
    adj.saturation !== 0 ||
    adj.temperature !== 0 ||
    adj.hue !== 0 ||
    adj.shadows !== 0 ||
    adj.highlights !== 0 ||
    adj.curvesContrast !== 0 ||
    adj.levelsBlack > 0 ||
    adj.levelsWhite < 255 ||
    adj.colorBalanceR !== 0 ||
    adj.colorBalanceG !== 0 ||
    adj.colorBalanceB !== 0 ||
    adj.grain > 0;

  if (needsPixelPass) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    const expMult = Math.pow(2, adj.exposure / 65);
    const brightAdd = adj.brightness * 1.4;
    const contrastFactor =
      (259 * (adj.contrast * 1.2 + 255)) / (255 * (259 - adj.contrast * 1.2));
    const satMult = Math.max(0, 1 + adj.saturation / 100);
    const tempShift = adj.temperature * 0.65;
    const blackLvl = adj.levelsBlack;
    const whiteLvl = Math.max(blackLvl + 10, adj.levelsWhite);
    const lvlScale = 255 / (whiteLvl - blackLvl);
    const curveStrength = adj.curvesContrast / 60;
    const hueRad = (adj.hue * Math.PI) / 180;
    const hueCos = Math.cos(hueRad);
    const hueSin = Math.sin(hueRad);

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a === 0) continue;

      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      // Levels + exposure + brightness
      r = (r - blackLvl) * lvlScale * expMult + brightAdd;
      g = (g - blackLvl) * lvlScale * expMult + brightAdd;
      b = (b - blackLvl) * lvlScale * expMult + brightAdd;

      // Contrast
      r = contrastFactor * (r - 128) + 128;
      g = contrastFactor * (g - 128) + 128;
      b = contrastFactor * (b - 128) + 128;

      // Shadows / Highlights selective lift
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (adj.shadows !== 0 && lum < 0.5) {
        const weight = Math.pow(1 - lum * 2, 1.5);
        const delta = adj.shadows * 0.7 * weight;
        r += delta;
        g += delta;
        b += delta;
      }
      if (adj.highlights !== 0 && lum > 0.5) {
        const weight = Math.pow((lum - 0.5) * 2, 1.5);
        const delta = adj.highlights * 0.7 * weight;
        r += delta;
        g += delta;
        b += delta;
      }

      // S-curve contrast
      if (curveStrength !== 0) {
        const applyCurve = (v: number) => {
          const n = clamp255(v) / 255;
          const s = n - curveStrength * Math.sin(n * Math.PI * 2) * 0.25;
          return s * 255;
        };
        r = applyCurve(r);
        g = applyCurve(g);
        b = applyCurve(b);
      }

      // Temperature + Color balance
      r += tempShift + adj.colorBalanceR * 0.9;
      g += adj.colorBalanceG * 0.9;
      b += -tempShift * 0.8 + adj.colorBalanceB * 0.9;

      // Saturation
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      r = gray + (r - gray) * satMult;
      g = gray + (g - gray) * satMult;
      b = gray + (b - gray) * satMult;

      // Hue rotation
      if (adj.hue !== 0) {
        const nr =
          r * (0.213 + hueCos * 0.787 - hueSin * 0.213) +
          g * (0.715 - hueCos * 0.715 - hueSin * 0.715) +
          b * (0.072 - hueCos * 0.072 + hueSin * 0.928);
        const ng =
          r * (0.213 - hueCos * 0.213 + hueSin * 0.143) +
          g * (0.715 + hueCos * 0.285 + hueSin * 0.14) +
          b * (0.072 - hueCos * 0.072 - hueSin * 0.283);
        const nb =
          r * (0.213 - hueCos * 0.213 - hueSin * 0.787) +
          g * (0.715 - hueCos * 0.715 + hueSin * 0.715) +
          b * (0.072 + hueCos * 0.928 + hueSin * 0.072);
        r = nr;
        g = ng;
        b = nb;
      }

      // Film grain
      if (adj.grain > 0) {
        const noise = (Math.sin(i * 12.9898) * 43758.5453 - Math.floor(Math.sin(i * 12.9898) * 43758.5453) - 0.5) * adj.grain * 1.1;
        r += noise;
        g += noise;
        b += noise;
      }

      data[i] = clamp255(r);
      data[i + 1] = clamp255(g);
      data[i + 2] = clamp255(b);
    }

    ctx.putImageData(imgData, 0, 0);
  }

  // Sharpness 3x3 unsharp kernel
  if (adj.sharpness > 0) {
    const amount = (adj.sharpness / 100) * 0.8;
    const src = ctx.getImageData(0, 0, w, h);
    const dst = ctx.createImageData(w, h);
    const s = src.data;
    const d = dst.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
          d[idx] = s[idx];
          d[idx + 1] = s[idx + 1];
          d[idx + 2] = s[idx + 2];
          d[idx + 3] = s[idx + 3];
          continue;
        }
        const up = ((y - 1) * w + x) * 4;
        const dn = ((y + 1) * w + x) * 4;
        const lf = (y * w + (x - 1)) * 4;
        const rt = (y * w + (x + 1)) * 4;
        for (let c = 0; c < 3; c++) {
          const val = s[idx + c] * (1 + 4 * amount) - (s[up + c] + s[dn + c] + s[lf + c] + s[rt + c]) * amount;
          d[idx + c] = clamp255(val);
        }
        d[idx + 3] = s[idx + 3];
      }
    }
    ctx.putImageData(dst, 0, 0);
  }

  // Vignette & Light Glow & Texture overlays
  if (adj.lightGlow > 0) {
    ctx.save();
    const g = ctx.createRadialGradient(w * 0.28, h * 0.22, 10, w * 0.3, h * 0.25, Math.max(w, h) * 0.72);
    g.addColorStop(0, `rgba(255, 224, 168, ${(adj.lightGlow / 180).toFixed(3)})`);
    g.addColorStop(0.5, `rgba(255, 190, 120, ${(adj.lightGlow / 340).toFixed(3)})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (adj.vignette > 0) {
    ctx.save();
    const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, `rgba(0,0,0,${Math.min(0.88, adj.vignette / 110).toFixed(3)})`);
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (adj.textureOverlay !== "none") {
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = "#ffffff";
    if (adj.textureOverlay === "grid") {
      for (let x = 0; x < w; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    } else if (adj.textureOverlay === "halftone") {
      ctx.fillStyle = "#ffffff";
      for (let y = 6; y < h; y += 14) {
        for (let x = 6; x < w; x += 14) {
          ctx.beginPath();
          ctx.arc(x, y, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (adj.textureOverlay === "paper") {
      ctx.fillStyle = "#f8fafc";
      for (let i = 0; i < 600; i++) {
        const px = ((i * 7919) % w);
        const py = ((i * 6271) % h);
        ctx.fillRect(px, py, 2, 2);
      }
    }
    ctx.restore();
  }

  return canvas;
}

export async function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Erro ao carregar imagem."));
    img.src = src;
  });
}

export async function renderPhotoProjectToCanvas(
  project: PhotoProjectData,
  targetCanvas: HTMLCanvasElement,
  imageCache: Map<string, HTMLImageElement>,
  showCheckerboard = false
): Promise<void> {
  targetCanvas.width = project.width;
  targetCanvas.height = project.height;
  const ctx = targetCanvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, project.width, project.height);

  if (showCheckerboard && project.backgroundColor === "transparent") {
    const sz = 16;
    for (let y = 0; y < project.height; y += sz) {
      for (let x = 0; x < project.width; x += sz) {
        ctx.fillStyle = ((x / sz + y / sz) % 2 === 0) ? "#e2e8f0" : "#cbd5e1";
        ctx.fillRect(x, y, sz, sz);
      }
    }
  } else if (project.backgroundColor !== "transparent") {
    ctx.fillStyle = project.backgroundColor || "#ffffff";
    ctx.fillRect(0, 0, project.width, project.height);
  }

  const offscreen = document.createElement("canvas");

  for (const layer of project.layers) {
    if (!layer.visible) continue;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
    ctx.globalCompositeOperation = layer.blendMode || "source-over";

    const cx = layer.x + layer.width / 2;
    const cy = layer.y + layer.height / 2;
    ctx.translate(cx, cy);
    ctx.rotate(((layer.rotation || 0) * Math.PI) / 180);
    ctx.transform(1, layer.skewY || 0, layer.skewX || 0, 1, 0, 0);
    ctx.scale(layer.flipH ? -1 : 1, layer.flipV ? -1 : 1);

    if (layer.shadowBlur > 0) {
      ctx.shadowBlur = layer.shadowBlur;
      ctx.shadowColor = layer.shadowColor || "rgba(15, 23, 42, 0.45)";
      ctx.shadowOffsetY = Math.round(layer.shadowBlur * 0.28);
    }

    if ((layer.type === "image" || layer.type === "paint") && layer.imageDataUrl) {
      let img = imageCache.get(layer.imageDataUrl);
      if (!img) {
        try {
          img = await loadImageElement(layer.imageDataUrl);
          imageCache.set(layer.imageDataUrl, img);
        } catch {
          img = undefined;
        }
      }
      if (img) {
        const lw = Math.max(1, Math.round(layer.width));
        const lh = Math.max(1, Math.round(layer.height));
        const adj = layer.adjustments;
        if (adj) {
          offscreen.width = lw;
          offscreen.height = lh;
          const octx = offscreen.getContext("2d", { willReadFrequently: true });
          if (octx) {
            if (adj.blur > 0) {
              octx.filter = `blur(${adj.blur}px)`;
            } else {
              octx.filter = "none";
            }
            octx.clearRect(0, 0, lw, lh);
            octx.drawImage(img, 0, 0, lw, lh);
            octx.filter = "none";
            applyPixelAdjustments(offscreen, adj);
            ctx.drawImage(offscreen, -layer.width / 2, -layer.height / 2, layer.width, layer.height);
          } else {
            ctx.drawImage(img, -layer.width / 2, -layer.height / 2, layer.width, layer.height);
          }
        } else {
          ctx.drawImage(img, -layer.width / 2, -layer.height / 2, layer.width, layer.height);
        }

        // Optional floor reflection
        if (layer.reflectionAlpha > 0) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.45, layer.reflectionAlpha);
          ctx.translate(0, layer.height + 6);
          ctx.scale(1, -0.35);
          ctx.drawImage(img, -layer.width / 2, -layer.height / 2, layer.width, layer.height);
          ctx.restore();
        }
      }
    } else if (layer.type === "shape") {
      ctx.fillStyle = layer.fillColor || "#0b3ba8";
      ctx.strokeStyle = layer.strokeColor || "#ffffff";
      ctx.lineWidth = layer.strokeWidth || 0;
      const w = layer.width;
      const h = layer.height;
      if (layer.shapeKind === "circle") {
        ctx.beginPath();
        ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        if (layer.strokeWidth) ctx.stroke();
      } else if (layer.shapeKind === "line") {
        ctx.strokeStyle = layer.fillColor || "#0b3ba8";
        ctx.lineWidth = Math.max(4, layer.strokeWidth || 6);
        ctx.beginPath();
        ctx.moveTo(-w / 2, 0);
        ctx.lineTo(w / 2, 0);
        ctx.stroke();
      } else {
        const radius = layer.shapeKind === "pill" ? Math.min(w, h) / 2 : 16;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, radius);
        ctx.fill();
        if (layer.strokeWidth) ctx.stroke();
      }
    } else if (layer.type === "text") {
      const fSize = layer.fontSize || 48;
      const fWeight = layer.fontWeight || "800";
      const fFamily = layer.fontFamily || "Manrope, sans-serif";
      ctx.font = `${fWeight} ${fSize}px ${fFamily}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const lines = (layer.text || "Texto").split("\n");
      const lineH = fSize * 1.18;
      if (layer.textBg && layer.textBg !== "transparent") {
        const maxW = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 36;
        const boxH = lines.length * lineH + 20;
        ctx.fillStyle = layer.textBg;
        ctx.beginPath();
        ctx.roundRect(-maxW / 2, -boxH / 2, maxW, boxH, 12);
        ctx.fill();
      }
      ctx.fillStyle = layer.textColor || "#081120";
      const startY = -((lines.length - 1) * lineH) / 2;
      lines.forEach((line, idx) => {
        ctx.fillText(line, 0, startY + idx * lineH);
      });
    }

    ctx.restore();
  }
}

/**
 * Magic Background Removal:
 * - Samples perimeter clusters accurately (skipping already-transparent pixels, handling studio gradients & JPEG noise)
 * - Supports "border" flood-fill (keeps interior matching details safe) or "global" (removes enclosed holes like arms/letters)
 * - Smooth perceptual feathering and light anti-halo decontamination
 */
export async function removeImageBackground(
  dataUrl: string,
  options: {
    tolerance?: number; // 8 to 140
    feather?: number; // 0 to 40
    targetHex?: string; // optional override instead of auto border sampling
    mode?: "border" | "global";
  } = {}
): Promise<string> {
  const tolerance = Math.max(8, Math.min(160, options.tolerance ?? 46));
  const feather = Math.max(0, Math.min(50, options.feather ?? 16));
  const mode = options.mode ?? "border";

  const img = await loadImageElement(dataUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return dataUrl;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return dataUrl;

  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Build reference palette (either single explicit targetHex, or top perimeter clusters)
  const palette: Array<[number, number, number]> = [];
  if (options.targetHex && /^#[0-9a-fA-F]{6}$/.test(options.targetHex)) {
    palette.push([
      parseInt(options.targetHex.slice(1, 3), 16),
      parseInt(options.targetHex.slice(3, 5), 16),
      parseInt(options.targetHex.slice(5, 7), 16),
    ]);
  } else {
    const samples: Array<[number, number, number]> = [];
    const stepX = Math.max(1, Math.floor(w / 24));
    const stepY = Math.max(1, Math.floor(h / 24));
    const insetX = w > 12 ? 2 : 0;
    const insetY = h > 12 ? 2 : 0;

    const pushSample = (px: number, py: number) => {
      const idx = (py * w + px) * 4;
      if (d[idx + 3] > 28) {
        samples.push([d[idx], d[idx + 1], d[idx + 2]]);
      }
    };

    for (let x = insetX; x < w - insetX; x += stepX) {
      pushSample(x, insetY);
      pushSample(x, h - 1 - insetY);
    }
    for (let y = insetY; y < h - insetY; y += stepY) {
      pushSample(insetX, y);
      pushSample(w - 1 - insetX, y);
    }

    if (samples.length === 0) {
      // Already transparent borders -> nothing safe to strip automatically
      return canvas.toDataURL("image/png");
    }

    // Group perimeter pixels into clusters (within 32 RGB distance)
    const clusters: Array<{ r: number; g: number; b: number; count: number }> = [];
    for (const [sr, sg, sb] of samples) {
      let matched = false;
      for (const cl of clusters) {
        const cr = cl.r / cl.count;
        const cg = cl.g / cl.count;
        const cb = cl.b / cl.count;
        if (Math.hypot(sr - cr, sg - cg, sb - cb) <= 34) {
          cl.r += sr;
          cl.g += sg;
          cl.b += sb;
          cl.count += 1;
          matched = true;
          break;
        }
      }
      if (!matched) {
        clusters.push({ r: sr, g: sg, b: sb, count: 1 });
      }
    }

    clusters.sort((a, b) => b.count - a.count);
    const totalSamples = samples.length;
    // Keep top dominant cluster plus any secondary backdrop cluster with >= 18% perimeter share
    for (let k = 0; k < Math.min(3, clusters.length); k++) {
      const cl = clusters[k];
      if (k === 0 || cl.count >= totalSamples * 0.18) {
        palette.push([
          Math.round(cl.r / cl.count),
          Math.round(cl.g / cl.count),
          Math.round(cl.b / cl.count),
        ]);
      }
    }
  }

  const maxDist = tolerance + feather;

  // Perceptually weighted color distance
  const minPaletteDist = (pxIdx: number): number => {
    const i = pxIdx * 4;
    if (d[i + 3] === 0) return 0;
    const pr = d[i];
    const pg = d[i + 1];
    const pb = d[i + 2];
    let best = 999;
    for (let k = 0; k < palette.length; k++) {
      const [rr, rg, rb] = palette[k];
      const rMean = (pr + rr) * 0.5;
      const dr = pr - rr;
      const dg = pg - rg;
      const db = pb - rb;
      // Weighted Euclidean (redmean) scaled roughly comparable to RGB Euclidean
      const dist = Math.sqrt(
        (2 + rMean / 256) * dr * dr +
          4 * dg * dg +
          (2 + (255 - rMean) / 256) * db * db
      ) * 0.58;
      if (dist < best) best = dist;
    }
    return best;
  };

  if (mode === "global") {
    const totalPx = w * h;
    for (let px = 0; px < totalPx; px++) {
      const i = px * 4;
      if (d[i + 3] === 0) continue;
      const dist = minPaletteDist(px);
      if (dist <= tolerance) {
        d[i + 3] = 0;
      } else if (dist <= maxDist) {
        const t = (dist - tolerance) / Math.max(1, feather);
        const smooth = t * t * (3 - 2 * t);
        d[i + 3] = Math.round(d[i + 3] * smooth);
      }
    }
    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL("image/png");
  }

  // Border flood-fill (BFS from perimeter)
  const totalPx = w * h;
  const visited = new Uint8Array(totalPx);
  const queue = new Int32Array(totalPx);
  let head = 0;
  let tail = 0;

  const pushIfSeed = (pxIdx: number) => {
    if (visited[pxIdx]) return;
    const i = pxIdx * 4;
    if (d[i + 3] < 16 || minPaletteDist(pxIdx) <= maxDist) {
      visited[pxIdx] = 1;
      queue[tail++] = pxIdx;
    }
  };

  for (let x = 0; x < w; x++) {
    pushIfSeed(x);
    pushIfSeed((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    pushIfSeed(y * w);
    pushIfSeed(y * w + (w - 1));
  }

  while (head < tail) {
    const curr = queue[head++];
    const i = curr * 4;
    if (d[i + 3] > 0) {
      const dist = minPaletteDist(curr);
      if (dist <= tolerance) {
        d[i + 3] = 0;
      } else {
        const t = Math.min(1, Math.max(0, (dist - tolerance) / Math.max(1, feather)));
        const smooth = t * t * (3 - 2 * t);
        d[i + 3] = Math.round(d[i + 3] * smooth);
      }
    }

    const cx = curr % w;
    const cy = Math.floor(curr / w);
    if (cx > 0) {
      const nb = curr - 1;
      if (!visited[nb] && (d[nb * 4 + 3] < 16 || minPaletteDist(nb) <= maxDist)) {
        visited[nb] = 1;
        queue[tail++] = nb;
      }
    }
    if (cx < w - 1) {
      const nb = curr + 1;
      if (!visited[nb] && (d[nb * 4 + 3] < 16 || minPaletteDist(nb) <= maxDist)) {
        visited[nb] = 1;
        queue[tail++] = nb;
      }
    }
    if (cy > 0) {
      const nb = curr - w;
      if (!visited[nb] && (d[nb * 4 + 3] < 16 || minPaletteDist(nb) <= maxDist)) {
        visited[nb] = 1;
        queue[tail++] = nb;
      }
    }
    if (cy < h - 1) {
      const nb = curr + w;
      if (!visited[nb] && (d[nb * 4 + 3] < 16 || minPaletteDist(nb) <= maxDist)) {
        visited[nb] = 1;
        queue[tail++] = nb;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL("image/png");
}

/**
 * Spot healing / object removal brush at normalized coordinates (nx, ny in 0..1)
 */
export async function applySpotHealToImage(
  dataUrl: string,
  nx: number,
  ny: number,
  radiusPx = 24
): Promise<string> {
  const img = await loadImageElement(dataUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, w, h);

  const cx = Math.round(nx * w);
  const cy = Math.round(ny * h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Sample average outer ring color around brush
  let sr = 0;
  let sg = 0;
  let sb = 0;
  let count = 0;
  const outer = radiusPx + 8;
  for (let angle = 0; angle < Math.PI * 2; angle += 0.25) {
    const sx = Math.max(0, Math.min(w - 1, Math.round(cx + Math.cos(angle) * outer)));
    const sy = Math.max(0, Math.min(h - 1, Math.round(cy + Math.sin(angle) * outer)));
    const i = (sy * w + sx) * 4;
    sr += d[i];
    sg += d[i + 1];
    sb += d[i + 2];
    count++;
  }
  if (!count) return dataUrl;
  const avgR = sr / count;
  const avgG = sg / count;
  const avgB = sb / count;

  for (let y = Math.max(0, cy - radiusPx); y < Math.min(h, cy + radiusPx); y++) {
    for (let x = Math.max(0, cx - radiusPx); x < Math.min(w, cx + radiusPx); x++) {
      const dist = Math.hypot(x - cx, y - cy);
      if (dist > radiusPx) continue;
      const blend = 1 - Math.pow(dist / radiusPx, 2);
      const i = (y * w + x) * 4;
      d[i] = clamp255(d[i] * (1 - blend) + avgR * blend);
      d[i + 1] = clamp255(d[i + 1] * (1 - blend) + avgG * blend);
      d[i + 2] = clamp255(d[i + 2] * (1 - blend) + avgB * blend);
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL("image/png");
}

export function mergeVisibleLayers(
  layers: PhotoLayer[],
  width: number,
  height: number,
  mergedDataUrl: string
): PhotoLayer[] {
  const hidden = layers.filter((l) => !l.visible);
  const flatLayer: PhotoLayer = {
    id: `layer-merged-${Date.now()}`,
    name: "Camada Mesclada",
    type: "image",
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: "source-over",
    x: 0,
    y: 0,
    width,
    height,
    rotation: 0,
    skewX: 0,
    skewY: 0,
    flipH: false,
    flipV: false,
    shadowBlur: 0,
    shadowColor: "#000000",
    reflectionAlpha: 0,
    imageDataUrl: mergedDataUrl,
    adjustments: createDefaultAdjustments(),
  };
  return [flatLayer, ...hidden];
}
