import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlignCenter,
  ArrowDown,
  ArrowUp,
  Brush,
  Check,
  Crop,
  Download,
  Eraser,
  Expand,
  Eye,
  EyeOff,
  FlipHorizontal,
  FlipVertical,
  Grid,
  ImagePlus,
  Layers,
  Lock,
  Maximize2,
  Move,
  Palette,
  Pipette,
  Redo2,
  RefreshCw,
  RotateCw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
  Wand2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type {
  BrandKitData,
  HandoffMediaPayload,
  LibraryItem,
  PhotoAdjustments,
  PhotoBlendMode,
  PhotoFilterPresetId,
  PhotoLayer,
  PhotoProjectData,
} from "../types/studio";
import {
  applySpotHealToImage,
  createDefaultAdjustments,
  getPresetAdjustments,
  loadImageElement,
  mergeVisibleLayers,
  removeImageBackground,
  renderPhotoProjectToCanvas,
} from "../lib/imageProcessor";
import { downloadBlob, getSafeFilename, rasterizeSvgToDataUrl } from "../lib/pdf";

interface PhotoStudioEditorProps {
  initialProject?: PhotoProjectData | null;
  pendingHandoff?: HandoffMediaPayload | null;
  library: LibraryItem[];
  brandKits: BrandKitData[];
  onConsumeHandoff?: () => void;
  onSaveProject: (project: PhotoProjectData) => Promise<void>;
  onSaveToLibrary: (title: string, subtitle: string, payload: unknown) => void;
}

type ToolMode =
  | "move"
  | "select_rect"
  | "crop"
  | "brush"
  | "eraser"
  | "spot_heal"
  | "eyedropper";

type RightDockTab = "layers" | "transform" | "adjustments" | "cutout";

interface CanvasFormatPreset {
  id: string;
  category: string;
  label: string;
  width: number;
  height: number;
}

const CANVAS_FORMAT_PRESETS: CanvasFormatPreset[] = [
  { id: "post_1_1", category: "Redes Sociais", label: "Post Feed Quadrado (1:1)", width: 1080, height: 1080 },
  { id: "post_4_5", category: "Redes Sociais", label: "Post Retrato Instagram (4:5)", width: 1080, height: 1350 },
  { id: "story_9_16", category: "Redes Sociais", label: "Story / Reels / Status (9:16)", width: 1080, height: 1920 },
  { id: "thumb_16_9", category: "Redes Sociais", label: "Miniatura / YouTube (16:9)", width: 1280, height: 720 },
  { id: "banner_wide", category: "Banners", label: "Banner Horizontal Wide", width: 1920, height: 600 },
  { id: "banner_site", category: "Banners", label: "Banner Loja / Site", width: 1200, height: 400 },
  { id: "banner_hero", category: "Banners", label: "Banner Hero / Capa", width: 1920, height: 800 },
  { id: "banner_fullhd", category: "Banners", label: "Banner Painel Full HD", width: 1920, height: 1080 },
  { id: "cartaz_a4", category: "Cartazes e Impressos", label: "Cartaz / Pôster Vertical A4", width: 1240, height: 1754 },
  { id: "cartaz_evento", category: "Cartazes e Impressos", label: "Cartaz Evento / Culto", width: 1080, height: 1528 },
  { id: "panfleto_a5", category: "Cartazes e Impressos", label: "Panfleto / Flyer Digital", width: 1480, height: 2100 },
  { id: "convite", category: "Cartazes e Impressos", label: "Convite Digital", width: 1080, height: 1520 },
  { id: "ebook_cover", category: "Publicações", label: "Capa E-book Profissional", width: 1120, height: 1584 },
];

const QUICK_FORMAT_PILLS: Array<{ id: string; shortLabel: string }> = [
  { id: "post_1_1", shortLabel: "Post 1:1" },
  { id: "banner_wide", shortLabel: "Banner Wide" },
  { id: "cartaz_a4", shortLabel: "Cartaz A4" },
  { id: "panfleto_a5", shortLabel: "Panfleto" },
  { id: "story_9_16", shortLabel: "Story 9:16" },
  { id: "thumb_16_9", shortLabel: "Miniatura 16:9" },
  { id: "ebook_cover", shortLabel: "Capa E-book" },
];

const FILTER_PRESETS: Array<{ id: PhotoFilterPresetId; label: string }> = [
  { id: "original", label: "Original" },
  { id: "retrato", label: "Retrato" },
  { id: "cinematografico", label: "Cinema" },
  { id: "vintage", label: "Vintage" },
  { id: "pb", label: "P&B" },
  { id: "hdr", label: "HDR" },
  { id: "paisagem", label: "Paisagem" },
  { id: "retro", label: "Retrô" },
  { id: "moderno", label: "Moderno" },
];

const BLEND_MODES: Array<{ id: PhotoBlendMode; label: string }> = [
  { id: "source-over", label: "Normal" },
  { id: "multiply", label: "Multiplicar" },
  { id: "screen", label: "Tela / Clarear" },
  { id: "overlay", label: "Sobrepor" },
  { id: "darken", label: "Escurecer" },
  { id: "lighten", label: "Luminosidade" },
];

function createEmptyPhotoProject(): PhotoProjectData {
  return {
    id: `photo-proj-${Date.now()}`,
    name: "Nova Arte Digital",
    width: 1080,
    height: 1080,
    backgroundColor: "#ffffff",
    layers: [],
    updatedAt: new Date().toISOString(),
  };
}

export function PhotoStudioEditor({
  initialProject,
  pendingHandoff,
  library,
  brandKits,
  onConsumeHandoff,
  onSaveProject,
  onSaveToLibrary,
}: PhotoStudioEditorProps) {
  const [project, setProject] = useState<PhotoProjectData>(() => initialProject || createEmptyPhotoProject());
  const [selectedLayerId, setSelectedLayerId] = useState<string>(
    () => initialProject?.layers[initialProject.layers.length - 1]?.id || "",
  );
  const [tool, setTool] = useState<ToolMode>("move");
  const [rightTab, setRightTab] = useState<RightDockTab>("layers");

  // Viewport & Zoom ("fit" auto-calculates exact aspect scaling inside stage)
  const [zoomMode, setZoomMode] = useState<"fit" | "manual">("fit");
  const [manualZoom, setManualZoom] = useState(0.55);
  const [showFitPicker, setShowFitPicker] = useState(false);
  const [stageBox, setStageBox] = useState<{ w: number; h: number }>({ w: 560, h: 460 });
  const [showGuides, setShowGuides] = useState(false);

  // Brush & Color
  const [brushColor, setBrushColor] = useState("#0b3ba8");
  const [brushSize, setBrushSize] = useState(22);
  const [selectionBox, setSelectionBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  // Background Removal controls
  const [bgTolerance, setBgTolerance] = useState(46);
  const [bgFeather, setBgFeather] = useState(14);
  const [bgMode, setBgMode] = useState<"border" | "global">("border");
  const [bgUseCustomColor, setBgUseCustomColor] = useState(false);
  const [bgTargetHex, setBgTargetHex] = useState("#ffffff");

  // Custom dimensions UI state
  const [customW, setCustomW] = useState(() => initialProject?.width || 1080);
  const [customH, setCustomH] = useState(() => initialProject?.height || 1080);

  // History & Feedback
  const [history, setHistory] = useState<PhotoProjectData[]>([]);
  const [redoStack, setRedoStack] = useState<PhotoProjectData[]>([]);
  const [busyAction, setBusyAction] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [exportFmt, setExportFmt] = useState<"png" | "jpeg" | "webp">("png");
  const [exportQuality, setExportQuality] = useState(94);
  const [showLibraryPicker, setShowLibraryPicker] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const originalImageBackupRef = useRef<Map<string, string>>(new Map());
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    mode: "move" | "rect" | "paint";
    startCanvasX: number;
    startCanvasY: number;
    origLayerX: number;
    origLayerY: number;
    snapshotPushed: boolean;
    paintCanvas?: HTMLCanvasElement;
    paintLayerId?: string;
  }>({
    active: false,
    mode: "move",
    startCanvasX: 0,
    startCanvasY: 0,
    origLayerX: 0,
    origLayerY: 0,
    snapshotPushed: false,
  });

  useEffect(() => {
    if (initialProject) {
      setProject(initialProject);
      setCustomW(initialProject.width);
      setCustomH(initialProject.height);
      setSelectedLayerId(initialProject.layers[initialProject.layers.length - 1]?.id || "");
      setZoomMode("fit");
      setHistory([]);
      setRedoStack([]);
    }
  }, [initialProject]);

  // Measure available stage box cleanly so ANY aspect ratio (Banner, Cartaz, Post, Story) fits proportionally
  useEffect(() => {
    const el = stageContainerRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 80 && rect.height > 80) {
        setStageBox({ w: Math.floor(rect.width - 32), h: Math.floor(rect.height - 32) });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fitScale = useMemo(() => {
    const sw = Math.max(220, Math.min(stageBox.w, 920));
    const sh = Math.max(220, Math.min(stageBox.h, 480));
    return Math.max(0.08, Math.min(sw / project.width, sh / project.height, 0.95));
  }, [stageBox.w, stageBox.h, project.width, project.height]);

  const effectiveZoom = zoomMode === "fit" ? fitScale : manualZoom;
  const displayWidth = Math.max(40, Math.round(project.width * effectiveZoom));
  const displayHeight = Math.max(40, Math.round(project.height * effectiveZoom));

  const activePreset = useMemo(
    () => CANVAS_FORMAT_PRESETS.find((f) => f.width === project.width && f.height === project.height) || null,
    [project.width, project.height],
  );

  const commitProject = (updater: (prev: PhotoProjectData) => PhotoProjectData, recordHistory = true) => {
    setProject((prev) => {
      if (recordHistory) {
        setHistory((h) => [...h.slice(-24), prev]);
        setRedoStack([]);
      }
      const next = updater(prev);
      return { ...next, updatedAt: new Date().toISOString() };
    });
  };

  const applyCanvasFormat = (newWidth: number, newHeight: number, presetLabel?: string) => {
    const w = Math.max(120, Math.min(4096, Math.round(newWidth)));
    const h = Math.max(120, Math.min(4096, Math.round(newHeight)));
    setCustomW(w);
    setCustomH(h);
    setZoomMode("fit");
    commitProject((prev) => {
      // Gently re-center layers when changing format so nothing gets lost outside bounds
      const scaleRatio = Math.min(w / Math.max(1, prev.width), h / Math.max(1, prev.height));
      const repositioned = prev.layers.map((layer) => {
        if (layer.type === "paint") return layer;
        const nw = Math.max(24, Math.round(layer.width * scaleRatio));
        const nh = Math.max(24, Math.round(layer.height * scaleRatio));
        const relCx = (layer.x + layer.width / 2) / Math.max(1, prev.width);
        const relCy = (layer.y + layer.height / 2) / Math.max(1, prev.height);
        return {
          ...layer,
          width: nw,
          height: nh,
          x: Math.round(relCx * w - nw / 2),
          y: Math.round(relCy * h - nh / 2),
        };
      });
      return { ...prev, width: w, height: h, layers: repositioned };
    });
    setStatusMessage(
      presetLabel
        ? `Formato alterado para ${presetLabel} (${w} × ${h} px).`
        : `Tamanho da tela atualizado para ${w} × ${h} px.`,
    );
  };

  const addImageAsLayer = async (dataUrl: string, title: string) => {
    try {
      const img = await loadImageElement(dataUrl);
      imageCacheRef.current.set(dataUrl, img);
      const iw = img.naturalWidth || 800;
      const ih = img.naturalHeight || 800;
      const fitScaleImg = Math.min((project.width * 0.88) / iw, (project.height * 0.88) / ih, 1.5);
      const lw = Math.max(40, Math.round(iw * fitScaleImg));
      const lh = Math.max(40, Math.round(ih * fitScaleImg));
      const id = `layer-${Date.now()}-${Math.floor(Math.random() * 999)}`;
      originalImageBackupRef.current.set(id, dataUrl);
      const layer: PhotoLayer = {
        id,
        name: title.slice(0, 32) || "Imagem",
        type: "image",
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: "source-over",
        x: Math.round((project.width - lw) / 2),
        y: Math.round((project.height - lh) / 2),
        width: lw,
        height: lh,
        rotation: 0,
        skewX: 0,
        skewY: 0,
        flipH: false,
        flipV: false,
        shadowBlur: 0,
        shadowColor: "#081120",
        reflectionAlpha: 0,
        imageDataUrl: dataUrl,
        adjustments: createDefaultAdjustments(),
      };
      commitProject((prev) => ({
        ...prev,
        layers: [...prev.layers, layer],
      }));
      setSelectedLayerId(layer.id);
      setStatusMessage(`Foto "${layer.name}" adicionada na tela (${project.width} × ${project.height} px).`);
    } catch {
      setStatusMessage("Não foi possível carregar esta imagem.");
    }
  };

  useEffect(() => {
    if (pendingHandoff && pendingHandoff.target === "photo_studio" && pendingHandoff.dataUrl) {
      void addImageAsLayer(pendingHandoff.dataUrl, pendingHandoff.title || "Arte Recebida");
      onConsumeHandoff?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingHandoff]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    void renderPhotoProjectToCanvas(project, canvas, imageCacheRef.current, true).then(() => {
      if (cancelled || !canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      if (showGuides) {
        ctx.save();
        ctx.strokeStyle = "rgba(11, 59, 168, 0.28)";
        ctx.lineWidth = Math.max(2, Math.round(project.width / 450));
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(project.width / 3, 0);
        ctx.lineTo(project.width / 3, project.height);
        ctx.moveTo((project.width * 2) / 3, 0);
        ctx.lineTo((project.width * 2) / 3, project.height);
        ctx.moveTo(0, project.height / 3);
        ctx.lineTo(project.width, project.height / 3);
        ctx.moveTo(0, (project.height * 2) / 3);
        ctx.lineTo(project.width, (project.height * 2) / 3);
        ctx.stroke();
        ctx.restore();
      }

      if (selectionBox && selectionBox.w > 4 && selectionBox.h > 4) {
        ctx.save();
        ctx.strokeStyle = "#0b3ba8";
        ctx.lineWidth = Math.max(3, Math.round(project.width / 350));
        ctx.setLineDash([12, 8]);
        ctx.strokeRect(selectionBox.x, selectionBox.y, selectionBox.w, selectionBox.h);
        ctx.fillStyle = "rgba(11, 59, 168, 0.12)";
        ctx.fillRect(selectionBox.x, selectionBox.y, selectionBox.w, selectionBox.h);
        ctx.restore();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [project, showGuides, selectionBox]);

  const selectedLayer =
    project.layers.find((l) => l.id === selectedLayerId) ||
    project.layers[project.layers.length - 1] ||
    null;

  // Smart target for image operations (selected image layer OR topmost visible image layer)
  const targetImageLayer = useMemo(() => {
    if (selectedLayer && selectedLayer.type === "image" && selectedLayer.imageDataUrl) {
      return selectedLayer;
    }
    return [...project.layers].reverse().find((l) => l.type === "image" && l.imageDataUrl) || null;
  }, [selectedLayer, project.layers]);

  const updateLayerById = (layerId: string, patch: Partial<PhotoLayer>, recordHistory = true) => {
    commitProject(
      (prev) => ({
        ...prev,
        layers: prev.layers.map((l) => (l.id === layerId ? { ...l, ...patch } : l)),
      }),
      recordHistory,
    );
  };

  const updateSelectedLayer = (patch: Partial<PhotoLayer>, recordHistory = true) => {
    if (!selectedLayer) return;
    updateLayerById(selectedLayer.id, patch, recordHistory);
  };

  const updateLayerAdjustment = (patch: Partial<PhotoAdjustments>) => {
    if (!targetImageLayer) return;
    const base = targetImageLayer.adjustments || createDefaultAdjustments();
    updateLayerById(targetImageLayer.id, { adjustments: { ...base, ...patch } }, false);
  };

  const handleUndo = () => {
    if (!history.length) return;
    const previous = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setRedoStack((r) => [...r, project]);
    setProject(previous);
    setCustomW(previous.width);
    setCustomH(previous.height);
  };

  const handleRedo = () => {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setHistory((h) => [...h, project]);
    setProject(next);
    setCustomW(next.width);
    setCustomH(next.height);
  };

  const handleUploadFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          void addImageAsLayer(reader.result, file.name.replace(/\.[^.]+$/, ""));
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = "";
  };

  const handleImportFromLibrary = async (item: LibraryItem) => {
    const payload = item.payload as Record<string, unknown> | null;
    if (!payload) return;
    if (typeof payload.coverImageDataUrl === "string" && payload.coverImageDataUrl) {
      await addImageAsLayer(payload.coverImageDataUrl, item.title);
      setShowLibraryPicker(false);
      return;
    }
    if (typeof payload.dataUrl === "string" && payload.dataUrl) {
      await addImageAsLayer(payload.dataUrl, item.title);
      setShowLibraryPicker(false);
      return;
    }
    if (typeof payload.svgCode === "string" && payload.svgCode) {
      const png = await rasterizeSvgToDataUrl(payload.svgCode, project.width, project.height);
      if (png) await addImageAsLayer(png, item.title);
      setShowLibraryPicker(false);
    }
  };

  const handleAddTextLayer = () => {
    const fSize = Math.max(28, Math.round(Math.min(project.width, project.height) * 0.065));
    const lw = Math.round(project.width * 0.72);
    const lh = Math.round(fSize * 2.2);
    const layer: PhotoLayer = {
      id: `layer-txt-${Date.now()}`,
      name: "Texto Editável",
      type: "text",
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: "source-over",
      x: Math.round((project.width - lw) / 2),
      y: Math.round((project.height - lh) / 2),
      width: lw,
      height: lh,
      rotation: 0,
      skewX: 0,
      skewY: 0,
      flipH: false,
      flipV: false,
      shadowBlur: 0,
      shadowColor: "#081120",
      reflectionAlpha: 0,
      text: "SEU TÍTULO AQUI",
      fontFamily: "Manrope",
      fontSize: fSize,
      fontWeight: "800",
      textColor: brushColor,
      textBg: "transparent",
    };
    commitProject((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelectedLayerId(layer.id);
    setRightTab("transform");
    setTool("move");
    setStatusMessage("Camada de texto adicionada. Edite o conteúdo no painel direito.");
  };

  const handleAddShapeLayer = (shapeKind: "rect" | "circle" | "pill" | "line") => {
    const base = Math.round(Math.min(project.width, project.height) * 0.3);
    const w = shapeKind === "line" ? Math.round(project.width * 0.6) : base;
    const h = shapeKind === "line" ? 14 : shapeKind === "pill" ? Math.round(base * 0.36) : base;
    const layer: PhotoLayer = {
      id: `layer-shp-${Date.now()}`,
      name:
        shapeKind === "rect"
          ? "Retângulo"
          : shapeKind === "circle"
            ? "Círculo"
            : shapeKind === "pill"
              ? "Faixa Pílula"
              : "Linha",
      type: "shape",
      visible: true,
      locked: false,
      opacity: 0.94,
      blendMode: "source-over",
      x: Math.round((project.width - w) / 2),
      y: Math.round((project.height - h) / 2),
      width: w,
      height: h,
      rotation: 0,
      skewX: 0,
      skewY: 0,
      flipH: false,
      flipV: false,
      shadowBlur: 0,
      shadowColor: "#081120",
      reflectionAlpha: 0,
      shapeKind,
      fillColor: brushColor,
      strokeColor: "#ffffff",
      strokeWidth: 0,
    };
    commitProject((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelectedLayerId(layer.id);
    setRightTab("transform");
    setTool("move");
  };

  const handleRemoveBackground = async (customOpts?: {
    tolerance?: number;
    feather?: number;
    mode?: "border" | "global";
    targetHex?: string;
  }) => {
    if (!targetImageLayer || !targetImageLayer.imageDataUrl) {
      setStatusMessage("Importe uma foto primeiro para usar o removedor de fundo.");
      return;
    }

    const tol = customOpts?.tolerance ?? bgTolerance;
    const fth = customOpts?.feather ?? bgFeather;
    const mode = customOpts?.mode ?? bgMode;
    const targetHex = customOpts?.targetHex ?? (bgUseCustomColor ? bgTargetHex : undefined);

    // Always run extraction from original un-eroded backup if available for cleaner tolerance tweaks
    if (!originalImageBackupRef.current.has(targetImageLayer.id)) {
      originalImageBackupRef.current.set(targetImageLayer.id, targetImageLayer.imageDataUrl);
    }
    const sourceDataUrl = originalImageBackupRef.current.get(targetImageLayer.id) || targetImageLayer.imageDataUrl;

    setSelectedLayerId(targetImageLayer.id);
    setBusyAction("Removendo fundo da imagem...");
    try {
      const cleaned = await removeImageBackground(sourceDataUrl, {
        tolerance: tol,
        feather: fth,
        mode,
        targetHex,
      });
      const loaded = await loadImageElement(cleaned);
      imageCacheRef.current.set(cleaned, loaded);

      commitProject((prev) => ({
        ...prev,
        // If there is only this photo on canvas, reveal checkerboard immediately so transparency is unmistakable;
        // if designing a banner/poster with other elements, keep canvas background intact
        backgroundColor: prev.layers.length <= 1 ? "transparent" : prev.backgroundColor,
        layers: prev.layers.map((l) =>
          l.id === targetImageLayer.id ? { ...l, imageDataUrl: cleaned } : l,
        ),
      }));
      setStatusMessage(
        `Fundo removido (tolerância ${tol}, suavização ${fth}px). Ajuste os controles na aba Fundo & Filtros se precisar refinar.`,
      );
    } catch {
      setStatusMessage("Não foi possível remover o fundo desta imagem.");
    } finally {
      setBusyAction("");
    }
  };

  const handleRestoreOriginalCutout = async () => {
    if (!targetImageLayer) return;
    const orig = originalImageBackupRef.current.get(targetImageLayer.id);
    if (!orig) {
      setStatusMessage("Esta camada já está com a imagem original.");
      return;
    }
    const loaded = await loadImageElement(orig);
    imageCacheRef.current.set(orig, loaded);
    updateLayerById(targetImageLayer.id, { imageDataUrl: orig });
    setStatusMessage("Imagem original da camada restaurada.");
  };

  const handleAlignLayer = (action: "center" | "fit" | "cover") => {
    if (!selectedLayer) return;
    if (action === "center") {
      updateSelectedLayer({
        x: Math.round((project.width - selectedLayer.width) / 2),
        y: Math.round((project.height - selectedLayer.height) / 2),
      });
      return;
    }
    const ratio = selectedLayer.width / Math.max(1, selectedLayer.height);
    let nw = project.width;
    let nh = project.height;
    if (action === "fit") {
      const s = Math.min(project.width / Math.max(1, selectedLayer.width), project.height / Math.max(1, selectedLayer.height));
      nw = Math.round(selectedLayer.width * s);
      nh = Math.round(selectedLayer.height * s);
    } else {
      const s = Math.max(project.width / Math.max(1, selectedLayer.width), project.height / Math.max(1, selectedLayer.height));
      nw = Math.round(selectedLayer.width * s);
      nh = Math.round(selectedLayer.height * s);
      if (!Number.isFinite(nw) || !Number.isFinite(nh)) {
        nw = project.width;
        nh = Math.round(project.width / Math.max(0.1, ratio));
      }
    }
    updateSelectedLayer({
      width: nw,
      height: nh,
      x: Math.round((project.width - nw) / 2),
      y: Math.round((project.height - nh) / 2),
    });
  };

  const handleScaleLayerToPercent = (percent: number) => {
    if (!selectedLayer) return;
    const clamped = Math.max(5, Math.min(200, percent));
    const factor = clamped / 100;
    const fitFactor = Math.min(
      project.width / Math.max(1, selectedLayer.width),
      project.height / Math.max(1, selectedLayer.height),
    );
    const nw = Math.max(16, Math.round(selectedLayer.width * fitFactor * factor));
    const nh = Math.max(16, Math.round(selectedLayer.height * fitFactor * factor));
    updateSelectedLayer({
      width: nw,
      height: nh,
      x: Math.round((project.width - nw) / 2),
      y: Math.round((project.height - nh) / 2),
    });
    setStatusMessage(`Camada ajustada para ${clamped}% do formato (${nw} × ${nh} px).`);
  };

  const handleMoveLayerOrder = (layerId: string, dir: "up" | "down") => {
    commitProject((prev) => {
      const idx = prev.layers.findIndex((l) => l.id === layerId);
      if (idx === -1) return prev;
      const targetIdx = dir === "up" ? idx + 1 : idx - 1;
      if (targetIdx < 0 || targetIdx >= prev.layers.length) return prev;
      const copy = [...prev.layers];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return { ...prev, layers: copy };
    });
  };

  const handleMergeVisible = async () => {
    const off = document.createElement("canvas");
    await renderPhotoProjectToCanvas(project, off, imageCacheRef.current, false);
    const mergedUrl = off.toDataURL("image/png");
    const loaded = await loadImageElement(mergedUrl);
    imageCacheRef.current.set(mergedUrl, loaded);
    commitProject((prev) => ({
      ...prev,
      layers: mergeVisibleLayers(prev.layers, prev.width, prev.height, mergedUrl),
    }));
    setStatusMessage("Camadas visíveis mescladas em uma camada.");
  };

  const handleApplyCropSelection = async () => {
    if (!selectionBox || selectionBox.w < 20 || selectionBox.h < 20) return;
    const off = document.createElement("canvas");
    await renderPhotoProjectToCanvas(project, off, imageCacheRef.current, false);
    const cropped = document.createElement("canvas");
    cropped.width = Math.round(selectionBox.w);
    cropped.height = Math.round(selectionBox.h);
    const cctx = cropped.getContext("2d");
    if (!cctx) return;
    cctx.drawImage(
      off,
      selectionBox.x,
      selectionBox.y,
      selectionBox.w,
      selectionBox.h,
      0,
      0,
      cropped.width,
      cropped.height,
    );
    const dataUrl = cropped.toDataURL("image/png");
    const loaded = await loadImageElement(dataUrl);
    imageCacheRef.current.set(dataUrl, loaded);
    const newId = `layer-crop-${Date.now()}`;
    originalImageBackupRef.current.set(newId, dataUrl);
    const newLayer: PhotoLayer = {
      id: newId,
      name: "Recorte",
      type: "image",
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: "source-over",
      x: 0,
      y: 0,
      width: cropped.width,
      height: cropped.height,
      rotation: 0,
      skewX: 0,
      skewY: 0,
      flipH: false,
      flipV: false,
      shadowBlur: 0,
      shadowColor: "#081120",
      reflectionAlpha: 0,
      imageDataUrl: dataUrl,
      adjustments: createDefaultAdjustments(),
    };
    setCustomW(cropped.width);
    setCustomH(cropped.height);
    setZoomMode("fit");
    commitProject((prev) => ({
      ...prev,
      width: cropped.width,
      height: cropped.height,
      layers: [newLayer],
    }));
    setSelectedLayerId(newLayer.id);
    setSelectionBox(null);
    setTool("move");
    setStatusMessage(`Arte recortada para ${cropped.width} × ${cropped.height} px.`);
  };

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * project.width;
    const y = ((e.clientY - rect.top) / rect.height) * project.height;
    return { x, y };
  };

  const handleCanvasPointerDown = async (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getCanvasCoords(e);

    if (tool === "eyedropper") {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (ctx) {
        const px = ctx.getImageData(
          Math.max(0, Math.min(project.width - 1, Math.round(x))),
          Math.max(0, Math.min(project.height - 1, Math.round(y))),
          1,
          1,
        ).data;
        const hex = `#${[px[0], px[1], px[2]].map((n) => n.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
        setBrushColor(hex);
        setBgTargetHex(hex);
        setBgUseCustomColor(true);
        setStatusMessage(`Cor capturada: ${hex} (definida para pincel e remoção de fundo).`);
      }
      return;
    }

    if (tool === "spot_heal") {
      if (!targetImageLayer || !targetImageLayer.imageDataUrl) {
        setStatusMessage("Importe uma foto para remover objetos ou manchas.");
        return;
      }
      const nx = (x - targetImageLayer.x) / Math.max(1, targetImageLayer.width);
      const ny = (y - targetImageLayer.y) / Math.max(1, targetImageLayer.height);
      if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return;
      setBusyAction("Aplicando remoção de objeto...");
      try {
        const healed = await applySpotHealToImage(targetImageLayer.imageDataUrl, nx, ny, Math.max(12, brushSize));
        updateLayerById(targetImageLayer.id, { imageDataUrl: healed });
        setStatusMessage("Retoque aplicado na área clicada.");
      } finally {
        setBusyAction("");
      }
      return;
    }

    if (tool === "select_rect" || tool === "crop") {
      dragStateRef.current = {
        active: true,
        mode: "rect",
        startCanvasX: x,
        startCanvasY: y,
        origLayerX: 0,
        origLayerY: 0,
        snapshotPushed: false,
      };
      setSelectionBox({ x, y, w: 0, h: 0 });
      return;
    }

    if (tool === "brush" || tool === "eraser") {
      const targetLayer = selectedLayer && selectedLayer.type === "paint" ? selectedLayer : null;
      const pCanvas = document.createElement("canvas");
      pCanvas.width = project.width;
      pCanvas.height = project.height;
      const pCtx = pCanvas.getContext("2d");
      if (!pCtx) return;

      let paintLayerId = targetLayer?.id;
      if (targetLayer?.imageDataUrl) {
        try {
          const existingImg = await loadImageElement(targetLayer.imageDataUrl);
          pCtx.drawImage(existingImg, 0, 0, project.width, project.height);
        } catch {
          // fresh paint surface
        }
      } else {
        const newPaint: PhotoLayer = {
          id: `layer-paint-${Date.now()}`,
          name: tool === "eraser" ? "Borracha / Traço" : "Pintura Livre",
          type: "paint",
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: "source-over",
          x: 0,
          y: 0,
          width: project.width,
          height: project.height,
          rotation: 0,
          skewX: 0,
          skewY: 0,
          flipH: false,
          flipV: false,
          shadowBlur: 0,
          shadowColor: "#081120",
          reflectionAlpha: 0,
          imageDataUrl: pCanvas.toDataURL("image/png"),
        };
        paintLayerId = newPaint.id;
        commitProject((prev) => ({ ...prev, layers: [...prev.layers, newPaint] }));
        setSelectedLayerId(newPaint.id);
      }

      pCtx.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over";
      pCtx.strokeStyle = brushColor;
      pCtx.fillStyle = brushColor;
      pCtx.lineCap = "round";
      pCtx.lineJoin = "round";
      pCtx.lineWidth = brushSize;
      pCtx.beginPath();
      pCtx.moveTo(x, y);
      pCtx.lineTo(x + 0.1, y + 0.1);
      pCtx.stroke();

      dragStateRef.current = {
        active: true,
        mode: "paint",
        startCanvasX: x,
        startCanvasY: y,
        origLayerX: 0,
        origLayerY: 0,
        snapshotPushed: false,
        paintCanvas: pCanvas,
        paintLayerId,
      };
      return;
    }

    if (tool === "move") {
      const hit = [...project.layers]
        .reverse()
        .find(
          (l) =>
            l.visible &&
            !l.locked &&
            x >= l.x &&
            x <= l.x + l.width &&
            y >= l.y &&
            y <= l.y + l.height,
        );
      if (hit) {
        setSelectedLayerId(hit.id);
        dragStateRef.current = {
          active: true,
          mode: "move",
          startCanvasX: x,
          startCanvasY: y,
          origLayerX: hit.x,
          origLayerY: hit.y,
          snapshotPushed: false,
        };
      }
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ds = dragStateRef.current;
    if (!ds.active) return;
    const { x, y } = getCanvasCoords(e);

    if (ds.mode === "rect") {
      setSelectionBox({
        x: Math.min(ds.startCanvasX, x),
        y: Math.min(ds.startCanvasY, y),
        w: Math.abs(x - ds.startCanvasX),
        h: Math.abs(y - ds.startCanvasY),
      });
      return;
    }

    if (ds.mode === "paint" && ds.paintCanvas && ds.paintLayerId) {
      const pCtx = ds.paintCanvas.getContext("2d");
      if (!pCtx) return;
      pCtx.lineTo(x, y);
      pCtx.stroke();
      const updatedUrl = ds.paintCanvas.toDataURL("image/png");
      setProject((prev) => ({
        ...prev,
        layers: prev.layers.map((l) => (l.id === ds.paintLayerId ? { ...l, imageDataUrl: updatedUrl } : l)),
      }));
      return;
    }

    if (ds.mode === "move" && selectedLayer && !selectedLayer.locked) {
      const dx = x - ds.startCanvasX;
      const dy = y - ds.startCanvasY;
      const shouldPush = !ds.snapshotPushed;
      if (shouldPush) ds.snapshotPushed = true;
      commitProject(
        (prev) => ({
          ...prev,
          layers: prev.layers.map((l) =>
            l.id === selectedLayer.id
              ? { ...l, x: Math.round(ds.origLayerX + dx), y: Math.round(ds.origLayerY + dy) }
              : l,
          ),
        }),
        shouldPush,
      );
    }
  };

  const handleCanvasPointerUp = () => {
    dragStateRef.current.active = false;
  };

  const renderCleanExport = async (mime: "image/png" | "image/jpeg" | "image/webp", q = 0.94): Promise<string> => {
    const out = document.createElement("canvas");
    await renderPhotoProjectToCanvas(project, out, imageCacheRef.current, false);
    return out.toDataURL(mime, q);
  };

  const handleExport = async () => {
    setBusyAction("Exportando arte...");
    try {
      const mime = exportFmt === "jpeg" ? "image/jpeg" : exportFmt === "webp" ? "image/webp" : "image/png";
      const dataUrl = await renderCleanExport(mime, exportQuality / 100);
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      downloadBlob(blob, getSafeFilename(project.name, exportFmt === "jpeg" ? "jpg" : exportFmt));
      setStatusMessage("Arquivo exportado em alta resolução.");
    } finally {
      setBusyAction("");
    }
  };

  const handleSaveVault = async () => {
    setBusyAction("Salvando em Meus Projetos...");
    try {
      const thumb = await renderCleanExport("image/jpeg", 0.72);
      const next: PhotoProjectData = {
        ...project,
        thumbnailDataUrl: thumb,
        updatedAt: new Date().toISOString(),
      };
      setProject(next);
      await onSaveProject(next);
      setStatusMessage("Projeto salvo no cofre do ESTUDO DIGITAL.");
    } finally {
      setBusyAction("");
    }
  };

  const handleSaveCopyLibrary = async () => {
    setBusyAction("Enviando para Minha Biblioteca...");
    try {
      const dataUrl = await renderCleanExport("image/png", 0.95);
      onSaveToLibrary(project.name, `${project.width} × ${project.height} px · Estúdio de Fotografia`, {
        title: project.name,
        dataUrl,
        width: project.width,
        height: project.height,
        createdAt: new Date().toISOString(),
      });
      setStatusMessage("Arte enviada para Minha Biblioteca.");
    } finally {
      setBusyAction("");
    }
  };

  const libraryImages = library.filter((item) => {
    const p = item.payload as Record<string, unknown> | null;
    return Boolean(p && (p.coverImageDataUrl || p.dataUrl || p.svgCode));
  });

  const adj = targetImageLayer?.adjustments || createDefaultAdjustments();

  return (
    <div className="space-y-3">
      {/* Row 1: Project Identity & Primary Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#e4ebf5] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={project.name}
            onChange={(e) => commitProject((p) => ({ ...p, name: e.target.value }), false)}
            aria-label="Nome do projeto de fotografia"
            className="w-52 rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3 py-1.5 text-sm font-bold text-[#081120] focus:border-[#0b3ba8] focus:outline-none sm:w-64"
          />

          <input
            ref={uploadInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp"
            onChange={handleUploadFiles}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0b3ba8] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#092f87]"
          >
            <Upload className="h-3.5 w-3.5" />
            Importar Foto
          </button>
          <button
            type="button"
            onClick={() => setShowLibraryPicker((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#dbe6f5] bg-white px-3 py-1.5 text-xs font-semibold text-[#081120] hover:bg-[#f4f8fd]"
          >
            <ImagePlus className="h-3.5 w-3.5 text-[#0b3ba8]" />
            Da Biblioteca
          </button>
          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={() => {
              setRightTab("cutout");
              void handleRemoveBackground();
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#dfeefd] px-3 py-1.5 text-xs font-bold text-[#0b3ba8] hover:bg-[#cde4fc] disabled:opacity-50"
          >
            <Wand2 className="h-3.5 w-3.5" />
            Remover Fundo
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!history.length}
            title="Desfazer"
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#f8fbff] disabled:opacity-40"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={!redoStack.length}
            title="Refazer"
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#f8fbff] disabled:opacity-40"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowGuides((g) => !g)}
            className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
              showGuides ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]" : "border-[#dbe6f5] bg-white text-[#475569]"
            }`}
          >
            <Grid className="h-3.5 w-3.5" />
            Guias
          </button>
          <button
            type="button"
            onClick={handleSaveVault}
            disabled={Boolean(busyAction)}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#081120] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#1e293b] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            Salvar
          </button>
          <button
            type="button"
            onClick={handleSaveCopyLibrary}
            disabled={Boolean(busyAction)}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#0b3ba8] bg-white px-3 py-1.5 text-xs font-bold text-[#0b3ba8] hover:bg-[#f4f8fd]"
          >
            Para Biblioteca
          </button>
        </div>
      </div>

      {/* Row 2: Format & Canvas Base Configuration Bar */}
      <div className="space-y-2.5 rounded-2xl border border-[#e4ebf5] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#5b6d87]">
              Formato da Tela:
            </span>
            <select
              value={activePreset ? activePreset.id : "custom"}
              onChange={(e) => {
                const chosen = CANVAS_FORMAT_PRESETS.find((f) => f.id === e.target.value);
                if (chosen) applyCanvasFormat(chosen.width, chosen.height, chosen.label);
              }}
              aria-label="Selecionar formato da tela"
              className="rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3 py-1.5 text-xs font-bold text-[#081120] focus:border-[#0b3ba8] focus:outline-none"
            >
              {["Redes Sociais", "Banners", "Cartazes e Impressos", "Publicações"].map((cat) => (
                <optgroup key={cat} label={cat}>
                  {CANVAS_FORMAT_PRESETS.filter((f) => f.category === cat).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label} — {f.width} × {f.height} px
                    </option>
                  ))}
                </optgroup>
              ))}
              {!activePreset && (
                <option value="custom">
                  Personalizado ({project.width} × {project.height} px)
                </option>
              )}
            </select>

            <div className="flex items-center gap-1 rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-2 py-1">
              <input
                type="number"
                min={120}
                max={4096}
                value={customW}
                onChange={(e) => setCustomW(Number(e.target.value) || 1080)}
                aria-label="Largura em pixels"
                className="w-16 bg-transparent text-center font-mono-tech text-xs font-bold tabular-nums text-[#081120] focus:outline-none"
              />
              <span className="text-[11px] font-bold text-[#64748b]">×</span>
              <input
                type="number"
                min={120}
                max={4096}
                value={customH}
                onChange={(e) => setCustomH(Number(e.target.value) || 1080)}
                aria-label="Altura em pixels"
                className="w-16 bg-transparent text-center font-mono-tech text-xs font-bold tabular-nums text-[#081120] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => applyCanvasFormat(customW, customH)}
                title="Aplicar dimensões personalizadas"
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0b3ba8] px-2 py-0.5 text-[11px] font-bold text-white"
              >
                <Check className="h-3 w-3" />
                Aplicar
              </button>
              <button
                type="button"
                onClick={() => applyCanvasFormat(project.height, project.width, "Orientação Invertida")}
                title="Inverter Largura × Altura (Retrato / Paisagem)"
                className="cursor-pointer rounded-lg border border-[#dbe6f5] bg-white p-1 text-[#334155] hover:bg-[#dfeefd]"
              >
                <RefreshCw className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#5b6d87]">Tela Base:</span>
            <div className="inline-flex rounded-xl border border-[#dbe6f5] bg-[#f8fbff] p-0.5">
              <button
                type="button"
                onClick={() => commitProject((p) => ({ ...p, backgroundColor: "#ffffff" }))}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  project.backgroundColor.toLowerCase() === "#ffffff"
                    ? "bg-[#0b3ba8] text-white"
                    : "text-[#475569]"
                }`}
              >
                Branca
              </button>
              <button
                type="button"
                onClick={() => commitProject((p) => ({ ...p, backgroundColor: "transparent" }))}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  project.backgroundColor === "transparent"
                    ? "bg-[#0b3ba8] text-white"
                    : "text-[#475569]"
                }`}
              >
                Transparente
              </button>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#dbe6f5] bg-white px-2 py-1 text-[11px] font-semibold text-[#334155]">
              <span>Cor</span>
              <input
                type="color"
                value={project.backgroundColor === "transparent" ? "#ffffff" : project.backgroundColor}
                onChange={(e) => commitProject((p) => ({ ...p, backgroundColor: e.target.value.toUpperCase() }))}
                className="h-4 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
              />
            </label>
          </div>
        </div>

        {/* Quick Format Switchers */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#f1f5f9] pt-2">
          <span className="mr-1 text-[11px] font-semibold text-[#64748b]">Atalhos rápidos:</span>
          {QUICK_FORMAT_PILLS.map((q) => {
            const preset = CANVAS_FORMAT_PRESETS.find((f) => f.id === q.id);
            if (!preset) return null;
            const active = project.width === preset.width && project.height === preset.height;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => applyCanvasFormat(preset.width, preset.height, preset.label)}
                className={`cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  active
                    ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                    : "border-[#dbe6f5] bg-white text-[#334155] hover:border-[#0b3ba8]"
                }`}
              >
                {q.shortLabel} ({preset.width}×{preset.height})
              </button>
            );
          })}
        </div>
      </div>

      {showLibraryPicker && (
        <div className="rounded-2xl border border-[#dbe6f5] bg-white p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-bold text-[#081120]">Importar imagem da Minha Biblioteca ou Kit de Marca</p>
            <button type="button" onClick={() => setShowLibraryPicker(false)} className="cursor-pointer text-xs font-semibold text-[#0b3ba8]">
              Fechar
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {brandKits.map((kit) =>
              kit.logoDataUrl ? (
                <button
                  key={kit.id}
                  type="button"
                  onClick={() => {
                    void addImageAsLayer(kit.logoDataUrl!, `Logo ${kit.name}`);
                    setShowLibraryPicker(false);
                  }}
                  className="cursor-pointer rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3 py-1.5 text-xs font-semibold text-[#0b3ba8]"
                >
                  Logo: {kit.name}
                </button>
              ) : null,
            )}
            {libraryImages.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void handleImportFromLibrary(item)}
                className="cursor-pointer rounded-xl border border-[#dbe6f5] bg-white px-3 py-1.5 text-xs font-medium text-[#081120] hover:border-[#0b3ba8]"
              >
                {item.title}
              </button>
            ))}
            {libraryImages.length === 0 && brandKits.every((k) => !k.logoDataUrl) && (
              <p className="text-xs text-[#5b6d87]">Nenhuma imagem ou capa salva na Biblioteca ainda.</p>
            )}
          </div>
        </div>
      )}

      {/* Main 3-Column Studio Workspace */}
      <div className="grid gap-3 lg:grid-cols-12">
        {/* Left Organized Tools Rail */}
        <div className="space-y-3 rounded-2xl border border-[#e4ebf5] bg-white p-3 lg:col-span-2">
          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
              Seleção & Corte
            </p>
            <div className="grid grid-cols-3 gap-1.5 lg:grid-cols-1">
              {[
                { id: "move" as ToolMode, label: "Mover", icon: Move },
                { id: "select_rect" as ToolMode, label: "Selecionar", icon: Square },
                { id: "crop" as ToolMode, label: "Cortar Tela", icon: Crop },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTool(item.id)}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors ${
                      tool === item.id ? "bg-[#0b3ba8] text-white" : "bg-[#f8fbff] text-[#334155] hover:bg-[#dfeefd]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#e4ebf5] pt-2.5">
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
              Retoque & Pintura
            </p>
            <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-1">
              {[
                { id: "brush" as ToolMode, label: "Pincel", icon: Brush },
                { id: "eraser" as ToolMode, label: "Borracha", icon: Eraser },
                { id: "spot_heal" as ToolMode, label: "Remover Obj.", icon: Sparkles },
                { id: "eyedropper" as ToolMode, label: "Conta-gotas", icon: Pipette },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTool(item.id)}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors ${
                      tool === item.id ? "bg-[#0b3ba8] text-white" : "bg-[#f8fbff] text-[#334155] hover:bg-[#dfeefd]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 space-y-2 rounded-xl bg-[#f8fbff] p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#475569]">Cor ativa</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-tech text-[10px] text-[#475569]">{brushColor}</span>
                  <input
                    type="color"
                    value={brushColor}
                    onChange={(e) => setBrushColor(e.target.value.toUpperCase())}
                    className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </div>
              </div>
              <div>
                <label className="flex justify-between text-[11px] font-semibold text-[#475569]">
                  <span>Espessura</span>
                  <span className="font-mono-tech">{brushSize}px</span>
                </label>
                <input
                  type="range"
                  min={4}
                  max={80}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="w-full accent-[#0b3ba8]"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-[#e4ebf5] pt-2.5">
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
              Adicionar à Arte
            </p>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={handleAddTextLayer}
                className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-2 text-xs font-bold text-[#081120] hover:bg-[#f4f8fd]"
              >
                <Type className="h-3.5 w-3.5 text-[#0b3ba8]" />
                + Texto / Título
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleAddShapeLayer("rect")}
                  className="cursor-pointer rounded-lg border border-[#dbe6f5] bg-white py-1.5 text-[11px] font-semibold text-[#334155] hover:border-[#0b3ba8]"
                >
                  Retângulo
                </button>
                <button
                  type="button"
                  onClick={() => handleAddShapeLayer("circle")}
                  className="cursor-pointer rounded-lg border border-[#dbe6f5] bg-white py-1.5 text-[11px] font-semibold text-[#334155] hover:border-[#0b3ba8]"
                >
                  Círculo
                </button>
                <button
                  type="button"
                  onClick={() => handleAddShapeLayer("pill")}
                  className="cursor-pointer rounded-lg border border-[#dbe6f5] bg-white py-1.5 text-[11px] font-semibold text-[#334155] hover:border-[#0b3ba8]"
                >
                  Etiqueta
                </button>
                <button
                  type="button"
                  onClick={() => handleAddShapeLayer("line")}
                  className="cursor-pointer rounded-lg border border-[#dbe6f5] bg-white py-1.5 text-[11px] font-semibold text-[#334155] hover:border-[#0b3ba8]"
                >
                  Linha
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Center Proportional Artboard Workspace */}
        <div className="flex flex-col space-y-2.5 rounded-2xl border border-[#e4ebf5] bg-[#f4f8fd] p-3.5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setZoomMode("manual");
                  setManualZoom((z) => Math.max(0.1, +(Math.min(effectiveZoom, z) - 0.1).toFixed(2)));
                }}
                title="Diminuir zoom"
                className="cursor-pointer rounded-lg border border-[#dbe6f5] bg-white p-1.5 text-[#334155]"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <select
                value={zoomMode === "fit" ? "fit" : String(Math.round(effectiveZoom * 100))}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "fit") {
                    setZoomMode("fit");
                  } else {
                    setZoomMode("manual");
                    setManualZoom(Math.max(0.1, Math.min(1.8, Number(val) / 100)));
                  }
                }}
                title="Escolher tamanho de visualização"
                className="cursor-pointer rounded-lg border border-[#dbe6f5] bg-white px-1.5 py-1 font-mono-tech text-xs font-bold tabular-nums text-[#081120] focus:border-[#0b3ba8] focus:outline-none"
              >
                <option value="fit">Auto ({Math.round(fitScale * 100)}%)</option>
                {[15, 25, 35, 50, 65, 75, 85, 100, 125, 150].map((pct) => (
                  <option key={pct} value={String(pct)}>
                    {pct}%
                  </option>
                ))}
                {zoomMode === "manual" &&
                  ![15, 25, 35, 50, 65, 75, 85, 100, 125, 150].includes(Math.round(effectiveZoom * 100)) && (
                    <option value={String(Math.round(effectiveZoom * 100))}>
                      {Math.round(effectiveZoom * 100)}%
                    </option>
                  )}
              </select>
              <button
                type="button"
                onClick={() => {
                  setZoomMode("manual");
                  setManualZoom((z) => Math.min(1.8, +(Math.max(effectiveZoom, z) + 0.1).toFixed(2)));
                }}
                title="Aumentar zoom"
                className="cursor-pointer rounded-lg border border-[#dbe6f5] bg-white p-1.5 text-[#334155]"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowFitPicker((v) => !v)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${
                  showFitPicker
                    ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                    : "border-[#dbe6f5] bg-white text-[#475569] hover:border-[#0b3ba8]"
                }`}
              >
                <Maximize2 className="h-3 w-3" />
                Ajustar
              </button>

              {showFitPicker && (
                <div className="mt-1.5 flex w-full flex-wrap items-center gap-2 rounded-xl border border-[#bfdbfe] bg-white p-2.5 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#0b3ba8]">
                    Tamanho da tela:
                  </span>
                  {[25, 40, 50, 65, 75, 100].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => {
                        setZoomMode("manual");
                        setManualZoom(pct / 100);
                      }}
                      className={`cursor-pointer rounded-lg border px-2 py-0.5 font-mono-tech text-[11px] font-bold ${
                        zoomMode === "manual" && Math.round(effectiveZoom * 100) === pct
                          ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                          : "border-[#dbe6f5] bg-[#f8fbff] text-[#334155] hover:border-[#0b3ba8]"
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setZoomMode("fit")}
                    className={`cursor-pointer rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                      zoomMode === "fit"
                        ? "border-[#0b3ba8] bg-[#0b3ba8] text-white"
                        : "border-[#dbe6f5] bg-[#f8fbff] text-[#0b3ba8]"
                    }`}
                  >
                    Auto ({Math.round(fitScale * 100)}%)
                  </button>
                  <div className="flex w-full items-center gap-2 pt-0.5">
                    <span className="text-[10px] font-semibold text-[#64748b]">Ajuste fino:</span>
                    <input
                      type="range"
                      min={10}
                      max={150}
                      step={5}
                      value={Math.round(effectiveZoom * 100)}
                      onChange={(e) => {
                        setZoomMode("manual");
                        setManualZoom(Number(e.target.value) / 100);
                      }}
                      className="flex-1 accent-[#0b3ba8]"
                    />
                    <span className="min-w-[38px] text-right font-mono-tech text-[11px] font-bold text-[#081120]">
                      {Math.round(effectiveZoom * 100)}%
                    </span>
                  </div>
                  {selectedLayer && (
                    <div className="flex w-full flex-wrap items-center gap-1.5 border-t border-[#e4ebf5] pt-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#475569]">
                        Tamanho da camada:
                      </span>
                      {[25, 50, 75, 100].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => handleScaleLayerToPercent(pct)}
                          className="cursor-pointer rounded-lg border border-[#dbe6f5] bg-[#f8fbff] px-2 py-0.5 font-mono-tech text-[11px] font-bold text-[#0b3ba8] hover:border-[#0b3ba8]"
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              {selectedLayer && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleAlignLayer("center")}
                    title="Centralizar camada na tela"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#dbe6f5] bg-white px-2 py-1 text-[11px] font-semibold text-[#334155] hover:border-[#0b3ba8]"
                  >
                    <AlignCenter className="h-3 w-3 text-[#0b3ba8]" />
                    Centralizar
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFitPicker(true)}
                    title="Escolher tamanho para encaixar a camada"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#dbe6f5] bg-white px-2 py-1 text-[11px] font-semibold text-[#334155] hover:border-[#0b3ba8]"
                  >
                    <Expand className="h-3 w-3 text-[#0b3ba8]" />
                    Encaixar
                  </button>
                </div>
              )}
              <span className="font-mono-tech text-[11px] font-semibold tabular-nums text-[#475569]">
                {project.width} × {project.height} px
              </span>
            </div>
          </div>

          {selectionBox && selectionBox.w > 20 && selectionBox.h > 20 && (
            <div className="flex items-center justify-between rounded-xl border border-[#0b3ba8]/30 bg-[#dfeefd] px-3 py-2">
              <span className="text-xs font-bold text-[#0b3ba8]">
                Área selecionada: {Math.round(selectionBox.w)} × {Math.round(selectionBox.h)} px
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleApplyCropSelection()}
                  className="cursor-pointer rounded-lg bg-[#0b3ba8] px-3 py-1 text-[11px] font-bold text-white"
                >
                  Recortar Seleção
                </button>
                <button
                  type="button"
                  onClick={() => setSelectionBox(null)}
                  className="cursor-pointer rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#334155]"
                >
                  Limpar
                </button>
              </div>
            </div>
          )}

          {/* True-Proportion Artboard Stage */}
          <div
            ref={stageContainerRef}
            className="flex h-[460px] min-h-[340px] max-h-[520px] items-center justify-center overflow-auto rounded-xl border border-[#cbd5e1] bg-[#e2e8f0] p-4"
          >
            <div
              style={{
                width: `${displayWidth}px`,
                height: `${displayHeight}px`,
                aspectRatio: `${project.width} / ${project.height}`,
              }}
              className="relative shrink-0 shadow-[0_10px_32px_rgba(15,23,42,0.16)] ring-1 ring-[#94a3b8]/40"
            >
              <canvas
                ref={canvasRef}
                onPointerDown={(e) => void handleCanvasPointerDown(e)}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerLeave={handleCanvasPointerUp}
                style={{
                  width: "100%",
                  height: "100%",
                  display: "block",
                }}
                className="cursor-crosshair bg-white touch-none"
              />
            </div>
          </div>

          {(busyAction || statusMessage) && (
            <p className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-medium text-[#0b3ba8]">
              {busyAction || statusMessage}
            </p>
          )}

          {/* Export Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#dbe6f5] bg-white px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={exportFmt}
                onChange={(e) => setExportFmt(e.target.value as "png" | "jpeg" | "webp")}
                className="rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1 text-xs font-semibold"
              >
                <option value="png">PNG (Fundo Transparente / HD)</option>
                <option value="jpeg">JPG (Impressão / Redes)</option>
                <option value="webp">WebP (Web Leve)</option>
              </select>
              {exportFmt !== "png" && (
                <label className="flex items-center gap-1.5 text-xs text-[#475569]">
                  <span className="font-mono-tech tabular-nums">{exportQuality}%</span>
                  <input
                    type="range"
                    min={50}
                    max={100}
                    value={exportQuality}
                    onChange={(e) => setExportQuality(Number(e.target.value))}
                    className="w-20 accent-[#0b3ba8]"
                  />
                </label>
              )}
            </div>
            <button
              type="button"
              onClick={() => void handleExport()}
              disabled={Boolean(busyAction)}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0b3ba8] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#092f87] disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              Baixar Arte
            </button>
          </div>
        </div>

        {/* Right Organized 4-Tab Inspector */}
        <div className="space-y-3 rounded-2xl border border-[#e4ebf5] bg-white p-3.5 lg:col-span-4">
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#f4f8fd] p-1">
            {[
              { id: "layers" as RightDockTab, label: "Camadas", icon: Layers },
              { id: "transform" as RightDockTab, label: "Posição", icon: Move },
              { id: "adjustments" as RightDockTab, label: "Luz/Cor", icon: SlidersHorizontal },
              { id: "cutout" as RightDockTab, label: "Fundo", icon: Wand2 },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRightTab(t.id)}
                  className={`flex cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg py-1.5 text-[11px] font-bold transition-colors ${
                    rightTab === t.id ? "bg-[#0b3ba8] text-white" : "text-[#475569] hover:text-[#081120]"
                  }`}
                >
                  <Icon className="h-3 w-3 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: CAMADAS */}
          {rightTab === "layers" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#081120]">
                  Camadas na Arte ({project.layers.length})
                </span>
                {project.layers.length > 1 && (
                  <button
                    type="button"
                    onClick={() => void handleMergeVisible()}
                    className="cursor-pointer rounded-lg border border-[#dbe6f5] px-2.5 py-1 text-[11px] font-semibold text-[#0b3ba8] hover:bg-[#f8fbff]"
                  >
                    Mesclar Visíveis
                  </button>
                )}
              </div>

              <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                {[...project.layers].reverse().map((l) => (
                  <div
                    key={l.id}
                    onClick={() => setSelectedLayerId(l.id)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs ${
                      selectedLayer?.id === l.id
                        ? "border-[#0b3ba8] bg-[#dfeefd]/55"
                        : "border-[#e4ebf5] bg-white hover:bg-[#f8fbff]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-[#081120]">{l.name}</p>
                      <p className="text-[10px] text-[#64748b]">
                        {l.type === "image" ? "Foto" : l.type === "text" ? "Texto" : l.type === "shape" ? "Forma" : "Pincel"} · {Math.round(l.width)}×{Math.round(l.height)}
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          handleMoveLayerOrder(l.id, "up");
                        }}
                        title="Trazer para frente"
                        className="p-1 text-[#475569] hover:text-[#0b3ba8]"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          handleMoveLayerOrder(l.id, "down");
                        }}
                        title="Enviar para trás"
                        className="p-1 text-[#475569] hover:text-[#0b3ba8]"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          updateLayerById(l.id, { visible: !l.visible });
                        }}
                        className="p-1 text-[#475569]"
                      >
                        {l.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          updateLayerById(l.id, { locked: !l.locked });
                        }}
                        className="p-1 text-[#475569]"
                      >
                        {l.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          commitProject((prev) => ({
                            ...prev,
                            layers: prev.layers.filter((x) => x.id !== l.id),
                          }));
                        }}
                        className="p-1 text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                {project.layers.length === 0 && (
                  <p className="rounded-xl border border-dashed border-[#dbe6f5] p-4 text-center text-xs text-[#5b6d87]">
                    Tela pronta ({project.width} × {project.height} px). Importe uma foto ou adicione texto/formas para começar.
                  </p>
                )}
              </div>

              {selectedLayer && (
                <div className="space-y-3 border-t border-[#e4ebf5] pt-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-[#475569]">Mesclagem</label>
                      <select
                        value={selectedLayer.blendMode}
                        onChange={(e) => updateSelectedLayer({ blendMode: e.target.value as PhotoBlendMode })}
                        className="mt-1 w-full rounded-lg border border-[#dbe6f5] px-2 py-1 text-xs"
                      >
                        {BLEND_MODES.map((m) => (
                          <option key={m.id} value={m.id}>{m.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="flex justify-between text-[11px] font-semibold text-[#475569]">
                        <span>Opacidade</span>
                        <span className="font-mono-tech tabular-nums">{Math.round(selectedLayer.opacity * 100)}%</span>
                      </label>
                      <input
                        type="range"
                        min={5}
                        max={100}
                        value={Math.round(selectedLayer.opacity * 100)}
                        onChange={(e) => updateSelectedLayer({ opacity: Number(e.target.value) / 100 }, false)}
                        className="mt-2 w-full accent-[#0b3ba8]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: POSIÇÃO, TEXTO & FORMA */}
          {rightTab === "transform" && (
            <div className="max-h-[470px] space-y-3 overflow-y-auto pr-1">
              {!selectedLayer ? (
                <p className="rounded-xl bg-[#f8fbff] p-3 text-xs text-[#5b6d87]">
                  Selecione ou adicione uma camada para ajustar tamanho, alinhamento, texto ou forma.
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleAlignLayer("center")}
                      className="cursor-pointer rounded-xl border border-[#dbe6f5] bg-[#f8fbff] py-1.5 text-[11px] font-bold text-[#081120] hover:border-[#0b3ba8]"
                    >
                      Centralizar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAlignLayer("fit")}
                      className="cursor-pointer rounded-xl border border-[#dbe6f5] bg-[#f8fbff] py-1.5 text-[11px] font-bold text-[#081120] hover:border-[#0b3ba8]"
                    >
                      Encaixar 100%
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAlignLayer("cover")}
                      className="cursor-pointer rounded-xl border border-[#dbe6f5] bg-[#f8fbff] py-1.5 text-[11px] font-bold text-[#081120] hover:border-[#0b3ba8]"
                    >
                      Preencher Tela
                    </button>
                  </div>

                  {selectedLayer.type === "text" && (
                    <div className="space-y-2 rounded-xl border border-[#dbe6f5] bg-[#f8fbff] p-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#0b3ba8]">Texto da Camada</p>
                      <textarea
                        rows={2}
                        value={selectedLayer.text || ""}
                        onChange={(e) => updateSelectedLayer({ text: e.target.value }, false)}
                        className="w-full rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1.5 text-xs font-bold"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-[10px] font-semibold text-[#64748b]">Tamanho</label>
                          <input
                            type="number"
                            min={12}
                            max={260}
                            value={selectedLayer.fontSize || 48}
                            onChange={(e) => updateSelectedLayer({ fontSize: Number(e.target.value) || 48 }, false)}
                            className="mt-0.5 w-full rounded-lg border border-[#dbe6f5] bg-white px-2 py-1 text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-[#64748b]">Cor Texto</label>
                          <input
                            type="color"
                            value={selectedLayer.textColor || "#081120"}
                            onChange={(e) => updateSelectedLayer({ textColor: e.target.value }, false)}
                            className="mt-0.5 h-7 w-full cursor-pointer rounded border-0 bg-transparent"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-[#64748b]">Fonte</label>
                          <select
                            value={selectedLayer.fontFamily || "Manrope"}
                            onChange={(e) => updateSelectedLayer({ fontFamily: e.target.value }, false)}
                            className="mt-0.5 w-full rounded-lg border border-[#dbe6f5] bg-white px-1.5 py-1 text-[11px]"
                          >
                            <option value="Manrope">Manrope</option>
                            <option value="Playfair Display">Playfair</option>
                            <option value="Outfit">Outfit</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  {selectedLayer.type === "shape" && (
                    <div className="space-y-2 rounded-xl border border-[#dbe6f5] bg-[#f8fbff] p-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#0b3ba8]">Cores da Forma</p>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-[10px] font-semibold text-[#64748b]">Preenchimento</label>
                          <input
                            type="color"
                            value={selectedLayer.fillColor || "#0b3ba8"}
                            onChange={(e) => updateSelectedLayer({ fillColor: e.target.value }, false)}
                            className="mt-0.5 h-7 w-full cursor-pointer rounded border-0 bg-transparent"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-[#64748b]">Borda</label>
                          <input
                            type="color"
                            value={selectedLayer.strokeColor || "#ffffff"}
                            onChange={(e) => updateSelectedLayer({ strokeColor: e.target.value }, false)}
                            className="mt-0.5 h-7 w-full cursor-pointer rounded border-0 bg-transparent"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-[#64748b]">Espessura</label>
                          <input
                            type="number"
                            min={0}
                            max={40}
                            value={selectedLayer.strokeWidth || 0}
                            onChange={(e) => updateSelectedLayer({ strokeWidth: Number(e.target.value) || 0 }, false)}
                            className="mt-0.5 w-full rounded-lg border border-[#dbe6f5] bg-white px-2 py-1 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-[#475569]">Largura (px)</label>
                      <input
                        type="number"
                        min={16}
                        value={Math.round(selectedLayer.width)}
                        onChange={(e) => updateSelectedLayer({ width: Math.max(16, Number(e.target.value) || 100) }, false)}
                        className="mt-1 w-full rounded-lg border border-[#dbe6f5] px-2.5 py-1 font-mono-tech text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-[#475569]">Altura (px)</label>
                      <input
                        type="number"
                        min={16}
                        value={Math.round(selectedLayer.height)}
                        onChange={(e) => updateSelectedLayer({ height: Math.max(16, Number(e.target.value) || 100) }, false)}
                        className="mt-1 w-full rounded-lg border border-[#dbe6f5] px-2.5 py-1 font-mono-tech text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="flex justify-between text-[11px] font-semibold text-[#475569]">
                        <span>Rotação</span>
                        <span className="font-mono-tech tabular-nums">{selectedLayer.rotation}°</span>
                      </label>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={selectedLayer.rotation}
                        onChange={(e) => updateSelectedLayer({ rotation: Number(e.target.value) }, false)}
                        className="w-full accent-[#0b3ba8]"
                      />
                    </div>
                    <div>
                      <label className="flex justify-between text-[11px] font-semibold text-[#475569]">
                        <span>Inclinação X</span>
                        <span className="font-mono-tech tabular-nums">{selectedLayer.skewX.toFixed(2)}</span>
                      </label>
                      <input
                        type="range"
                        min={-50}
                        max={50}
                        value={Math.round(selectedLayer.skewX * 100)}
                        onChange={(e) => updateSelectedLayer({ skewX: Number(e.target.value) / 100 }, false)}
                        className="w-full accent-[#0b3ba8]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateSelectedLayer({ rotation: (selectedLayer.rotation + 90) % 360 })}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#dbe6f5] px-2.5 py-1 text-[11px] font-semibold"
                    >
                      <RotateCw className="h-3 w-3" /> 90°
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSelectedLayer({ flipH: !selectedLayer.flipH })}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#dbe6f5] px-2.5 py-1 text-[11px] font-semibold"
                    >
                      <FlipHorizontal className="h-3 w-3" /> Espelhar H
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSelectedLayer({ flipV: !selectedLayer.flipV })}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#dbe6f5] px-2.5 py-1 text-[11px] font-semibold"
                    >
                      <FlipVertical className="h-3 w-3" /> Espelhar V
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSelectedLayer({ shadowBlur: selectedLayer.shadowBlur ? 0 : 26 })}
                      className="cursor-pointer rounded-lg border border-[#dbe6f5] px-2.5 py-1 text-[11px] font-semibold"
                    >
                      {selectedLayer.shadowBlur ? "Remover Sombra" : "Sombra Suave"}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: LUZ & COR (Agrupado) */}
          {rightTab === "adjustments" && (
            <div className="max-h-[470px] space-y-3 overflow-y-auto pr-1">
              {!targetImageLayer ? (
                <p className="rounded-xl bg-[#f8fbff] p-3 text-xs text-[#5b6d87]">
                  Importe ou selecione uma foto para ajustar iluminação, cores e nitidez.
                </p>
              ) : (
                <>
                  <div className="space-y-2 rounded-xl border border-[#e4ebf5] bg-[#f8fbff] p-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#0b3ba8]">Iluminação</p>
                    {[
                      { key: "brightness" as const, label: "Brilho", min: -80, max: 80 },
                      { key: "contrast" as const, label: "Contraste", min: -80, max: 80 },
                      { key: "exposure" as const, label: "Exposição", min: -80, max: 80 },
                      { key: "shadows" as const, label: "Sombras", min: -80, max: 80 },
                      { key: "highlights" as const, label: "Realces", min: -80, max: 80 },
                    ].map((ctrl) => (
                      <div key={ctrl.key}>
                        <label className="flex justify-between text-[11px] font-semibold text-[#334155]">
                          <span>{ctrl.label}</span>
                          <span className="font-mono-tech tabular-nums text-[#0b3ba8]">{adj[ctrl.key]}</span>
                        </label>
                        <input
                          type="range"
                          min={ctrl.min}
                          max={ctrl.max}
                          value={adj[ctrl.key]}
                          onChange={(e) => updateLayerAdjustment({ [ctrl.key]: Number(e.target.value) })}
                          className="w-full accent-[#0b3ba8]"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2 rounded-xl border border-[#e4ebf5] bg-[#f8fbff] p-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#0b3ba8]">Cores</p>
                    {[
                      { key: "saturation" as const, label: "Saturação", min: -100, max: 100 },
                      { key: "temperature" as const, label: "Temperatura", min: -80, max: 80 },
                      { key: "hue" as const, label: "Matiz", min: -180, max: 180 },
                      { key: "colorBalanceR" as const, label: "Tom Vermelho", min: -40, max: 40 },
                      { key: "colorBalanceB" as const, label: "Tom Azul", min: -40, max: 40 },
                    ].map((ctrl) => (
                      <div key={ctrl.key}>
                        <label className="flex justify-between text-[11px] font-semibold text-[#334155]">
                          <span>{ctrl.label}</span>
                          <span className="font-mono-tech tabular-nums text-[#0b3ba8]">{adj[ctrl.key]}</span>
                        </label>
                        <input
                          type="range"
                          min={ctrl.min}
                          max={ctrl.max}
                          value={adj[ctrl.key]}
                          onChange={(e) => updateLayerAdjustment({ [ctrl.key]: Number(e.target.value) })}
                          className="w-full accent-[#0b3ba8]"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2 rounded-xl border border-[#e4ebf5] bg-[#f8fbff] p-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#0b3ba8]">Nitidez & Curvas</p>
                    {[
                      { key: "sharpness" as const, label: "Nitidez", min: 0, max: 100 },
                      { key: "curvesContrast" as const, label: "Curvas (S)", min: -40, max: 40 },
                    ].map((ctrl) => (
                      <div key={ctrl.key}>
                        <label className="flex justify-between text-[11px] font-semibold text-[#334155]">
                          <span>{ctrl.label}</span>
                          <span className="font-mono-tech tabular-nums text-[#0b3ba8]">{adj[ctrl.key]}</span>
                        </label>
                        <input
                          type="range"
                          min={ctrl.min}
                          max={ctrl.max}
                          value={adj[ctrl.key]}
                          onChange={(e) => updateLayerAdjustment({ [ctrl.key]: Number(e.target.value) })}
                          className="w-full accent-[#0b3ba8]"
                        />
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => updateLayerById(targetImageLayer.id, { adjustments: createDefaultAdjustments() })}
                    className="w-full cursor-pointer rounded-xl border border-[#dbe6f5] py-1.5 text-xs font-semibold text-[#0b3ba8] hover:bg-[#f4f8fd]"
                  >
                    Restaurar Ajustes Originais
                  </button>
                </>
              )}
            </div>
          )}

          {/* TAB 4: REMOÇÃO DE FUNDO & FILTROS */}
          {rightTab === "cutout" && (
            <div className="max-h-[470px] space-y-3 overflow-y-auto pr-1">
              {/* Dedicated Background Remover Panel */}
              <div className="space-y-2.5 rounded-xl border border-[#bfdbfe] bg-[#f4f8fd] p-3">
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-[#081120]">
                    <Wand2 className="h-3.5 w-3.5 text-[#0b3ba8]" />
                    Removedor de Fundo Inteligente
                  </p>
                  {targetImageLayer && (
                    <button
                      type="button"
                      onClick={() => void handleRestoreOriginalCutout()}
                      className="cursor-pointer text-[11px] font-semibold text-[#475569] underline"
                    >
                      Restaurar Foto
                    </button>
                  )}
                </div>

                <div>
                  <label className="flex justify-between text-[11px] font-semibold text-[#334155]">
                    <span>Tolerância de Cor</span>
                    <span className="font-mono-tech tabular-nums text-[#0b3ba8]">{bgTolerance}</span>
                  </label>
                  <input
                    type="range"
                    min={10}
                    max={120}
                    value={bgTolerance}
                    onChange={(e) => setBgTolerance(Number(e.target.value))}
                    className="w-full accent-[#0b3ba8]"
                  />
                </div>

                <div>
                  <label className="flex justify-between text-[11px] font-semibold text-[#334155]">
                    <span>Suavização das Bordas</span>
                    <span className="font-mono-tech tabular-nums text-[#0b3ba8]">{bgFeather}px</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={36}
                    value={bgFeather}
                    onChange={(e) => setBgFeather(Number(e.target.value))}
                    className="w-full accent-[#0b3ba8]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBgMode("border")}
                    className={`cursor-pointer rounded-lg border py-1.5 text-[11px] font-bold ${
                      bgMode === "border" ? "border-[#0b3ba8] bg-[#0b3ba8] text-white" : "border-[#dbe6f5] bg-white text-[#334155]"
                    }`}
                  >
                    Bordas (Auto)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBgMode("global")}
                    className={`cursor-pointer rounded-lg border py-1.5 text-[11px] font-bold ${
                      bgMode === "global" ? "border-[#0b3ba8] bg-[#0b3ba8] text-white" : "border-[#dbe6f5] bg-white text-[#334155]"
                    }`}
                  >
                    Cor em Toda Foto
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#dbe6f5] bg-white px-2.5 py-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-[#334155]">
                    <input
                      type="checkbox"
                      checked={bgUseCustomColor}
                      onChange={(e) => setBgUseCustomColor(e.target.checked)}
                      className="accent-[#0b3ba8]"
                    />
                    Cor específica (ou Conta-gotas)
                  </label>
                  <input
                    type="color"
                    value={bgTargetHex}
                    onChange={(e) => {
                      setBgTargetHex(e.target.value.toUpperCase());
                      setBgUseCustomColor(true);
                    }}
                    className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </div>

                <button
                  type="button"
                  disabled={!targetImageLayer || Boolean(busyAction)}
                  onClick={() => void handleRemoveBackground()}
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0b3ba8] py-2 text-xs font-bold text-white hover:bg-[#092f87] disabled:opacity-45"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  {targetImageLayer ? "Aplicar Remoção de Fundo" : "Importe uma foto primeiro"}
                </button>
              </div>

              {/* Filter Presets & Optical FX */}
              {targetImageLayer && (
                <>
                  <div className="space-y-2 border-t border-[#e4ebf5] pt-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5b6d87]">
                      <Palette className="h-3.5 w-3.5 text-[#0b3ba8]" />
                      Filtros Rápidos
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {FILTER_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            const patch = getPresetAdjustments(p.id);
                            updateLayerById(targetImageLayer.id, {
                              adjustments: { ...createDefaultAdjustments(), ...patch, preset: p.id },
                            });
                          }}
                          className={`cursor-pointer rounded-xl border px-2 py-2 text-[11px] font-semibold ${
                            adj.preset === p.id
                              ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                              : "border-[#dbe6f5] bg-white text-[#334155]"
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-[#e4ebf5] pt-3">
                    {[
                      { key: "blur" as const, label: "Desfoque Óptico", max: 18 },
                      { key: "vignette" as const, label: "Vinheta", max: 100 },
                      { key: "grain" as const, label: "Grão de Filme", max: 70 },
                      { key: "lightGlow" as const, label: "Brilho Suave", max: 100 },
                    ].map((fx) => (
                      <div key={fx.key}>
                        <label className="flex justify-between text-[11px] font-semibold text-[#334155]">
                          <span>{fx.label}</span>
                          <span className="font-mono-tech tabular-nums text-[#0b3ba8]">{adj[fx.key]}</span>
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={fx.max}
                          value={adj[fx.key]}
                          onChange={(e) => updateLayerAdjustment({ [fx.key]: Number(e.target.value) })}
                          className="w-full accent-[#0b3ba8]"
                        />
                      </div>
                    ))}

                    <div>
                      <label className="text-[11px] font-semibold text-[#334155]">Textura Overlay</label>
                      <select
                        value={adj.textureOverlay}
                        onChange={(e) =>
                          updateLayerAdjustment({
                            textureOverlay: e.target.value as PhotoAdjustments["textureOverlay"],
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-[#dbe6f5] px-2.5 py-1.5 text-xs"
                      >
                        <option value="none">Nenhuma</option>
                        <option value="paper">Papel Editorial</option>
                        <option value="halftone">Retícula Pontilhada</option>
                        <option value="grid">Grade Técnica</option>
                      </select>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
