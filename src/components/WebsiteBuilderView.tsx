import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Globe,
  ImagePlus,
  LayoutGrid,
  Link2,
  Loader2,
  Lock,
  Monitor,
  Palette,
  Plus,
  Save,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  X,
} from "lucide-react";
import type { WebsiteProductMediaItem, WebsiteProjectData } from "../types/studio";
import { safeFetchJson } from "../lib/api";
import { downloadBlob, getSafeFilename } from "../lib/pdf";

interface WebsiteBuilderViewProps {
  initialSite?: WebsiteProjectData | null;
  onSaveSite: (site: WebsiteProjectData) => void;
}

const SITE_TYPES = [
  "Site para empresa",
  "Loja / Catálogo de Produtos",
  "Página de vendas",
  "Landing page",
  "Portfólio profissional",
  "Site pessoal",
  "Site de eventos",
  "Site de apresentação",
];

const PRESET_TABS = [
  "Início",
  "Produtos",
  "Catálogo",
  "Sobre Nós",
  "Serviços",
  "Galeria",
  "Preços",
  "Depoimentos",
  "FAQ",
  "Contato",
];

const ALL_SECTIONS = [
  "Hero com CTA",
  "Catálogo com Fotos",
  "Sobre a marca",
  "Serviços / Produtos",
  "Diferenciais",
  "Depoimentos",
  "Perguntas Frequentes (FAQ)",
  "Contato & WhatsApp",
];

const BOLD_PALETTES: Array<{
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  tone: "vibrant" | "dark_bold" | "clean_strong";
}> = [
  { name: "Azul Elétrico", primary: "#0038FF", secondary: "#0A192F", accent: "#00D4FF", tone: "vibrant" },
  { name: "Preto & Ouro", primary: "#111827", secondary: "#09090B", accent: "#F59E0B", tone: "dark_bold" },
  { name: "Vermelho Rubi", primary: "#DC2626", secondary: "#1F0909", accent: "#FB7185", tone: "vibrant" },
  { name: "Roxo Neon", primary: "#6D28D9", secondary: "#0F0720", accent: "#EC4899", tone: "dark_bold" },
  { name: "Verde Esmeralda", primary: "#047857", secondary: "#022C22", accent: "#10B981", tone: "vibrant" },
  { name: "Laranja Solar", primary: "#EA580C", secondary: "#1C0D02", accent: "#FBBF24", tone: "vibrant" },
  { name: "Pink Impacto", primary: "#BE185D", secondary: "#1F0613", accent: "#F43F5E", tone: "vibrant" },
  { name: "Marinho & Ciano", primary: "#0B3BA8", secondary: "#081120", accent: "#06B6D4", tone: "clean_strong" },
];

function resizeProductImageToDataUrl(file: File, maxSize = 960, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Falha ao ler imagem."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Arquivo de imagem inválido."));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result || ""));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

export function WebsiteBuilderView({ initialSite, onSaveSite }: WebsiteBuilderViewProps) {
  const [siteType, setSiteType] = useState(initialSite?.siteType || SITE_TYPES[0]);
  const [brandName, setBrandName] = useState(initialSite?.brandName || "");
  const [tagline, setTagline] = useState(initialSite?.tagline || "");
  const [description, setDescription] = useState(initialSite?.summary || "");

  // Domínio Próprio & URL escolhida
  const [customDomain, setCustomDomain] = useState(initialSite?.customDomain || "");
  const [customSlug, setCustomSlug] = useState(initialSite?.customSlug || "");

  // Cores mais fortes & intensidade
  const [primaryHex, setPrimaryHex] = useState(initialSite?.primaryHex || "#0038FF");
  const [secondaryHex, setSecondaryHex] = useState(initialSite?.secondaryHex || "#0A192F");
  const [accentHex, setAccentHex] = useState(initialSite?.accentHex || "#00D4FF");
  const [themeTone, setThemeTone] = useState<"vibrant" | "dark_bold" | "clean_strong">(
    initialSite?.themeTone || "vibrant",
  );
  const [fontStyle, setFontStyle] = useState(initialSite?.fontStyle || "Moderna (Manrope & Inter)");

  // Abas escolhidas para o menu do site
  const [tabs, setTabs] = useState<string[]>(
    initialSite?.tabs && initialSite.tabs.length > 0
      ? initialSite.tabs
      : ["Início", "Produtos", "Sobre Nós", "Contato"],
  );
  const [customTabInput, setCustomTabInput] = useState("");

  // Seções
  const [sections, setSections] = useState<string[]>(
    initialSite?.sectionsSummary && initialSite.sectionsSummary.length > 0
      ? initialSite.sectionsSummary
      : ["Hero com CTA", "Catálogo com Fotos", "Sobre a marca", "Serviços / Produtos", "Contato & WhatsApp"],
  );

  // Fotos ilimitadas dos produtos
  const [productImages, setProductImages] = useState<WebsiteProductMediaItem[]>(
    initialSite?.productImages || [],
  );
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Detalhes comerciais & contato
  const [whatsappNumber, setWhatsappNumber] = useState(initialSite?.whatsappNumber || "5521986377749");
  const [ctaText, setCtaText] = useState(initialSite?.ctaText || "Falar no WhatsApp");
  const [contactEmail, setContactEmail] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [addressOrCity, setAddressOrCity] = useState("");
  const [mediaNotes, setMediaNotes] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [site, setSite] = useState<WebsiteProjectData | null>(initialSite ?? null);
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [viewMode, setViewMode] = useState<"preview" | "code">("preview");
  const [copied, setCopied] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [showDomainGuide, setShowDomainGuide] = useState(false);

  useEffect(() => {
    if (!initialSite) return;
    setSiteType(initialSite.siteType || SITE_TYPES[0]);
    setBrandName(initialSite.brandName || "");
    setTagline(initialSite.tagline || "");
    setDescription(initialSite.summary || "");
    setCustomDomain(initialSite.customDomain || "");
    setCustomSlug(initialSite.customSlug || "");
    setPrimaryHex(initialSite.primaryHex || "#0038FF");
    setSecondaryHex(initialSite.secondaryHex || "#0A192F");
    setAccentHex(initialSite.accentHex || "#00D4FF");
    setThemeTone(initialSite.themeTone || "vibrant");
    setFontStyle(initialSite.fontStyle || "Moderna (Manrope & Inter)");
    if (initialSite.tabs?.length) setTabs(initialSite.tabs);
    if (initialSite.sectionsSummary?.length) setSections(initialSite.sectionsSummary);
    if (initialSite.productImages?.length) setProductImages(initialSite.productImages);
    if (initialSite.whatsappNumber) setWhatsappNumber(initialSite.whatsappNumber);
    if (initialSite.ctaText) setCtaText(initialSite.ctaText);
    setSite(initialSite.htmlCode ? initialSite : null);
  }, [initialSite]);

  const normalizedCustomUrl = useMemo(() => {
    const cleanDomain = customDomain
      .trim()
      .replace(/^https?:\/\//i, "")
      .replace(/\/.*$/, "")
      .replace(/[^a-zA-Z0-9.-]/g, "")
      .toLowerCase();
    const cleanSlug = customSlug
      .trim()
      .replace(/^\/+|\/+$/g, "")
      .replace(/[^a-zA-Z0-9/_-]/g, "-")
      .toLowerCase();
    if (!cleanDomain) return "";
    return `https://${cleanDomain}${cleanSlug ? `/${cleanSlug}` : ""}`;
  }, [customDomain, customSlug]);

  const toggleSection = (sec: string) => {
    setSections((prev) => (prev.includes(sec) ? prev.filter((s) => s !== sec) : [...prev, sec]));
  };

  const toggleTab = (tab: string) => {
    setTabs((prev) => (prev.includes(tab) ? prev.filter((t) => t !== tab) : [...prev, tab]));
  };

  const handleAddCustomTab = () => {
    const cleaned = customTabInput.trim();
    if (!cleaned) return;
    if (!tabs.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setTabs((prev) => [...prev, cleaned]);
    }
    setCustomTabInput("");
  };

  const handleAddProductPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setError("");
    const added: WebsiteProductMediaItem[] = [];
    for (let i = 0; i < files.length; i += 1) {
      const f = files[i];
      if (!f.type.startsWith("image/")) continue;
      try {
        const dataUrl = await resizeProductImageToDataUrl(f, 960, 0.8);
        const cleanTitle = f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
        added.push({
          id: `prod-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          title: cleanTitle || `Produto ${productImages.length + added.length + 1}`,
          price: "",
          caption: "",
          dataUrl,
        });
      } catch {
        // skip unreadable image file
      }
    }
    if (added.length > 0) {
      setProductImages((prev) => [...prev, ...added]);
      if (!sections.includes("Catálogo com Fotos")) {
        setSections((prev) => [...prev, "Catálogo com Fotos"]);
      }
    }
    e.target.value = "";
  };

  const updateProductImageField = (
    id: string,
    field: "title" | "price" | "caption",
    value: string,
  ) => {
    setProductImages((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    );
  };

  const removeProductImage = (id: string) => {
    setProductImages((prev) => prev.filter((item) => item.id !== id));
  };

  const moveProductImage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= productImages.length) return;
    setProductImages((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setError("Descreva o que o seu site deve apresentar.");
      return;
    }
    setLoading(true);
    setError("");
    setSavedFlag(false);
    try {
      const data = await safeFetchJson<WebsiteProjectData>("/api/ai/website", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteType,
          brandName: brandName.trim() || "Minha Marca Digital",
          tagline: tagline.trim(),
          description: description.trim(),
          customDomain: customDomain.trim(),
          customSlug: customSlug.trim(),
          primaryHex,
          secondaryHex,
          accentHex,
          themeTone,
          fontStyle,
          whatsappNumber,
          ctaText: ctaText.trim() || "Falar no WhatsApp",
          contactEmail: contactEmail.trim(),
          instagramHandle: instagramHandle.trim(),
          addressOrCity: addressOrCity.trim(),
          tabs: tabs.length > 0 ? tabs : ["Início", "Produtos", "Contato"],
          sections,
          mediaNotes: mediaNotes.trim(),
          productImages,
        }),
      });
      setSite(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao gerar site com IA.");
    } finally {
      setLoading(false);
    }
  };

  const previewWidthClass =
    viewport === "mobile" ? "max-w-[375px]" : viewport === "tablet" ? "max-w-[768px]" : "w-full";

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="border-b border-[var(--border)] pb-5">
        <p className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#0b3ba8]">
          CRIAÇÃO DE SITES PRO · DOMÍNIO PRÓPRIO + GALERIA ILIMITADA + ABAS + CORES FORTES
        </p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
          Criador de Sites Profissionais
        </h1>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          Configure sua própria URL com domínio próprio, escolha as abas do menu, selecione paletas com cores fortes e adicione quantas fotos quiser para detalhar cada produto.
        </p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Coluna de Configuração Detalhada */}
        <form
          onSubmit={handleGenerate}
          className="space-y-5 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 lg:col-span-5"
        >
          {/* 1. URL & DOMÍNIO PRÓPRIO */}
          <div className="space-y-3 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-4 dark:border-[var(--border)] dark:bg-[var(--background)]">
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-[#0b3ba8]" />
              <h2 className="font-display text-sm font-extrabold text-[var(--foreground)]">
                1. Domínio Próprio & URL do Site
              </h2>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label className="text-[11px] font-bold text-[var(--muted-foreground)]">
                  Seu domínio próprio
                </label>
                <input
                  type="text"
                  value={customDomain}
                  onChange={(e) => setCustomDomain(e.target.value)}
                  placeholder="Ex: www.minhaloja.com.br"
                  className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--card)] px-3 py-2 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[var(--muted-foreground)]">
                  Caminho / URL da página
                </label>
                <input
                  type="text"
                  value={customSlug}
                  onChange={(e) => setCustomSlug(e.target.value)}
                  placeholder="Ex: catalogo ou oferta"
                  className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--card)] px-3 py-2 text-xs font-semibold"
                />
              </div>
            </div>

            {normalizedCustomUrl && (
              <div className="flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-[11px] font-mono-tech font-bold text-[#0b3ba8] ring-1 ring-[#dbe6f5] dark:bg-[var(--card)]">
                <Lock className="h-3 w-3 shrink-0 text-emerald-600" />
                <span className="truncate">{normalizedCustomUrl}</span>
              </div>
            )}
          </div>

          {/* 2. IDENTIDADE & DESCRIÇÃO DETALHADA */}
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold">Tipo de site</label>
                <select
                  value={siteType}
                  onChange={(e) => setSiteType(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-xs font-semibold"
                >
                  {SITE_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold">Nome da empresa / marca</label>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="Ex: Studio PH Artes"
                  className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-xs font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold">Frase de destaque / Slogan (Hero)</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Ex: Qualidade premium com entrega para todo o Brasil"
                className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-bold">Descrição detalhada do negócio, oferta e diferenciais</label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detalhe tudo sobre sua marca, público-alvo, garantias, formas de pagamento, diferenciais e história..."
                className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* 3. ABAS PERSONALIZADAS DO MENU DO SITE */}
          <div className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-display text-xs font-extrabold">
                <LayoutGrid className="h-4 w-4 text-[#0b3ba8]" />
                Abas do Menu do Site ({tabs.length})
              </span>
              <span className="text-[10px] font-semibold text-[var(--muted-foreground)]">
                Clique para ativar/desativar
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {Array.from(new Set([...PRESET_TABS, ...tabs])).map((tab) => {
                const active = tabs.includes(tab);
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => toggleTab(tab)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      active
                        ? "bg-[#0b3ba8] text-white"
                        : "border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)]"
                    }`}
                  >
                    <span>{tab}</span>
                    {active && <X className="h-3 w-3 opacity-80" />}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-1.5 pt-1">
              <input
                type="text"
                value={customTabInput}
                onChange={(e) => setCustomTabInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCustomTab();
                  }
                }}
                placeholder="Nova aba (ex: Cardápio, Promoções)"
                className="flex-1 rounded-xl border border-[var(--input)] bg-[var(--card)] px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={handleAddCustomTab}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#dfeefd] px-3 py-1.5 text-xs font-bold text-[#0b3ba8] hover:bg-[#cfe4fc]"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar
              </button>
            </div>
          </div>

          {/* 4. CORES MAIS FORTES & PALETAS VIBRANTES */}
          <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4">
            <div className="flex items-center gap-1.5">
              <Palette className="h-4 w-4 text-[#0b3ba8]" />
              <h2 className="font-display text-xs font-extrabold">
                Cores Mais Fortes & Paletas de Alto Impacto
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {BOLD_PALETTES.map((pal) => {
                const selected =
                  primaryHex.toLowerCase() === pal.primary.toLowerCase() &&
                  accentHex.toLowerCase() === pal.accent.toLowerCase();
                return (
                  <button
                    key={pal.name}
                    type="button"
                    onClick={() => {
                      setPrimaryHex(pal.primary);
                      setSecondaryHex(pal.secondary);
                      setAccentHex(pal.accent);
                      setThemeTone(pal.tone);
                    }}
                    className={`flex cursor-pointer flex-col gap-1 rounded-xl border p-2 text-left transition-all ${
                      selected
                        ? "border-[#0b3ba8] bg-[#dfeefd]/60 ring-1 ring-[#0b3ba8]"
                        : "border-[var(--border)] bg-[var(--card)] hover:border-[#0b3ba8]/50"
                    }`}
                  >
                    <div className="flex gap-1">
                      <span className="h-4 w-4 rounded-full border border-white/50" style={{ backgroundColor: pal.primary }} />
                      <span className="h-4 w-4 rounded-full border border-white/50" style={{ backgroundColor: pal.secondary }} />
                      <span className="h-4 w-4 rounded-full border border-white/50" style={{ backgroundColor: pal.accent }} />
                    </div>
                    <span className="truncate text-[10px] font-bold">{pal.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="text-[11px] font-bold">
                Principal
                <input
                  type="color"
                  value={primaryHex}
                  onChange={(e) => setPrimaryHex(e.target.value)}
                  className="mt-1 block h-9 w-full cursor-pointer rounded-lg border border-[var(--border)]"
                />
              </label>
              <label className="text-[11px] font-bold">
                Fundo / Base
                <input
                  type="color"
                  value={secondaryHex}
                  onChange={(e) => setSecondaryHex(e.target.value)}
                  className="mt-1 block h-9 w-full cursor-pointer rounded-lg border border-[var(--border)]"
                />
              </label>
              <label className="text-[11px] font-bold">
                Destaque / CTA
                <input
                  type="color"
                  value={accentHex}
                  onChange={(e) => setAccentHex(e.target.value)}
                  className="mt-1 block h-9 w-full cursor-pointer rounded-lg border border-[var(--border)]"
                />
              </label>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label className="text-[11px] font-bold">Intensidade das cores</label>
                <select
                  value={themeTone}
                  onChange={(e) =>
                    setThemeTone(e.target.value as "vibrant" | "dark_bold" | "clean_strong")
                  }
                  className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--card)] px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="vibrant">Cores Fortes & Vibrantes</option>
                  <option value="dark_bold">Escuro Premium (Dark Bold)</option>
                  <option value="clean_strong">Claro com Blocos Fortes</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold">Tipografia</label>
                <select
                  value={fontStyle}
                  onChange={(e) => setFontStyle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--card)] px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="Moderna (Manrope & Inter)">Moderna (Manrope & Inter)</option>
                  <option value="Editorial Sofisticada (Playfair & DM Sans)">Editorial Sofisticada</option>
                  <option value="Forte Comercial (Montserrat & Open Sans)">Forte Comercial</option>
                </select>
              </div>
            </div>
          </div>

          {/* 5. FOTOS ILIMITADAS DOS PRODUTOS */}
          <div className="space-y-3 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-4 dark:border-[var(--border)] dark:bg-[var(--background)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-1.5 font-display text-xs font-extrabold">
                  <ImagePlus className="h-4 w-4 text-[#0b3ba8]" />
                  Fotos dos Produtos ({productImages.length} · Sem limite!)
                </h2>
                <p className="text-[11px] text-[var(--muted-foreground)]">
                  Adicione quantas fotos quiser com nome, preço e detalhes de cada produto.
                </p>
              </div>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => void handleAddProductPhotos(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-3 py-2 text-xs font-bold text-white hover:bg-[#092f87]"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar Fotos
              </button>
            </div>

            {productImages.length > 0 && (
              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                {productImages.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex gap-3 rounded-2xl border border-[#dbe6f5] bg-white p-2.5 dark:border-[var(--border)] dark:bg-[var(--card)]"
                  >
                    <img
                      src={item.dataUrl}
                      alt={item.title}
                      className="h-20 w-20 shrink-0 rounded-xl border border-[#e4ebf5] object-cover"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => updateProductImageField(item.id, "title", e.target.value)}
                          placeholder="Nome do produto / serviço"
                          className="min-w-0 flex-1 rounded-lg border border-[var(--input)] bg-[var(--background)] px-2 py-1 text-xs font-bold"
                        />
                        <input
                          type="text"
                          value={item.price || ""}
                          onChange={(e) => updateProductImageField(item.id, "price", e.target.value)}
                          placeholder="R$ Preço"
                          className="w-24 rounded-lg border border-[var(--input)] bg-[var(--background)] px-2 py-1 text-xs font-semibold"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={item.caption || ""}
                        onChange={(e) => updateProductImageField(item.id, "caption", e.target.value)}
                        placeholder="Detalhe especificações, tamanhos, benefícios ou garantia..."
                        className="w-full rounded-lg border border-[var(--input)] bg-[var(--background)] px-2 py-1 text-[11px]"
                      />
                    </div>
                    <div className="flex flex-col justify-between gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveProductImage(idx, -1)}
                        title="Subir"
                        className="cursor-pointer rounded-lg p-1 text-[#64748b] hover:bg-[#f4f8fd] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === productImages.length - 1}
                        onClick={() => moveProductImage(idx, 1)}
                        title="Descer"
                        className="cursor-pointer rounded-lg p-1 text-[#64748b] hover:bg-[#f4f8fd] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeProductImage(item.id)}
                        title="Remover foto"
                        className="cursor-pointer rounded-lg p-1 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 6. SEÇÕES & DADOS DE CONTATO / CONVERSÃO */}
          <div>
            <p className="text-xs font-bold">Blocos e seções do site</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {ALL_SECTIONS.map((sec) => {
                const active = sections.includes(sec);
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => toggleSection(sec)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      active ? "bg-[#0b3ba8] text-white" : "border border-[var(--border)] bg-[var(--background)]"
                    }`}
                  >
                    {sec}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label className="text-[11px] font-bold">WhatsApp de conversão</label>
              <input
                type="text"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 font-mono-tech text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold">Texto do botão principal (CTA)</label>
              <input
                type="text"
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
                placeholder="Ex: Comprar no WhatsApp"
                className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold">Instagram (opcional)</label>
              <input
                type="text"
                value={instagramHandle}
                onChange={(e) => setInstagramHandle(e.target.value)}
                placeholder="@suaempresa"
                className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold">E-mail / Cidade (opcional)</label>
              <input
                type="text"
                value={contactEmail || addressOrCity}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.includes("@")) {
                    setContactEmail(val);
                    setAddressOrCity("");
                  } else {
                    setAddressOrCity(val);
                    setContactEmail("");
                  }
                }}
                placeholder="contato@empresa.com ou Rio de Janeiro"
                className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold">Instruções extras de design (opcional)</label>
            <input
              type="text"
              value={mediaNotes}
              onChange={(e) => setMediaNotes(e.target.value)}
              placeholder="Ex: Banner grande com contraste forte, selos de garantia e frete..."
              className="mt-1 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-xs"
            />
          </div>

          {error && <p className="text-xs font-semibold text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={loading || !description.trim()}
            className="ai-btn-glow inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl py-3 text-xs font-bold uppercase tracking-wide text-white disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? "Construindo site detalhado com IA..." : "Gerar Site Completo"}
          </button>
        </form>

        {/* Coluna de Prévia ao Vivo & Exportação */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setViewMode("preview")}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                  viewMode === "preview" ? "bg-[#0b3ba8] text-white" : "text-[var(--muted-foreground)]"
                }`}
              >
                <Eye className="h-3.5 w-3.5" /> Prévia ao vivo
              </button>
              <button
                type="button"
                onClick={() => setViewMode("code")}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                  viewMode === "code" ? "bg-[#0b3ba8] text-white" : "text-[var(--muted-foreground)]"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" /> Código HTML
              </button>
            </div>

            {viewMode === "preview" && (
              <div className="flex items-center gap-1 rounded-xl bg-[var(--background)] p-1">
                <button
                  type="button"
                  onClick={() => setViewport("desktop")}
                  className={`cursor-pointer rounded-lg p-1.5 ${viewport === "desktop" ? "bg-[#0b3ba8] text-white" : "text-[var(--muted-foreground)]"}`}
                  title="Desktop"
                >
                  <Monitor className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport("tablet")}
                  className={`cursor-pointer rounded-lg p-1.5 ${viewport === "tablet" ? "bg-[#0b3ba8] text-white" : "text-[var(--muted-foreground)]"}`}
                  title="Tablet"
                >
                  <Tablet className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport("mobile")}
                  className={`cursor-pointer rounded-lg p-1.5 ${viewport === "mobile" ? "bg-[#0b3ba8] text-white" : "text-[var(--muted-foreground)]"}`}
                  title="Celular"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {site && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      new Blob([site.htmlCode], { type: "text/html;charset=utf-8" }),
                      getSafeFilename(site.title || "index", "html"),
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#0b3ba8] px-3 py-1.5 text-xs font-bold text-white"
                >
                  <Download className="h-3.5 w-3.5" /> Baixar index.html
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSaveSite(site);
                    setSavedFlag(true);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#dfeefd] px-3 py-1.5 text-xs font-bold text-[#0b3ba8]"
                >
                  <Save className="h-3.5 w-3.5" /> {savedFlag ? "Salvo!" : "Salvar Projeto"}
                </button>
              </div>
            )}
          </div>

          {/* Barra estilo navegador exibindo a URL própria escolhida */}
          {(normalizedCustomUrl || site?.customDomain) && (
            <div className="flex items-center gap-2 rounded-2xl border border-[#dbe6f5] bg-white px-4 py-2 text-xs shadow-xs dark:border-[var(--border)] dark:bg-[var(--card)]">
              <div className="flex gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </div>
              <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-xl bg-[#f4f8fd] px-3 py-1 font-mono-tech text-[11px] font-bold text-[#0b3ba8] dark:bg-[var(--background)]">
                <Lock className="h-3 w-3 shrink-0 text-emerald-600" />
                <span className="truncate">
                  {normalizedCustomUrl ||
                    `https://${site?.customDomain}${site?.customSlug ? `/${site.customSlug}` : ""}`}
                </span>
              </div>
            </div>
          )}

          {!site ? (
            <div className="flex min-h-[520px] flex-col items-center justify-center rounded-3xl border border-dashed border-[var(--border)] bg-[var(--card)] p-8 text-center">
              <Globe className="h-12 w-12 text-[#0b3ba8]/70" />
              <h3 className="mt-3 font-display text-lg font-bold text-[var(--foreground)]">
                Seu site personalizado aparecerá aqui ao vivo
              </h3>
              <p className="mt-1 max-w-md text-xs text-[var(--muted-foreground)]">
                Escolha sua URL própria, selecione as abas do menu, escolha uma paleta com cores fortes, envie quantas fotos de produtos quiser e clique em <strong>Gerar Site Completo</strong>.
              </p>
            </div>
          ) : viewMode === "preview" ? (
            <div className="flex justify-center rounded-3xl border border-[var(--border)] bg-[#e8eef7] p-3 dark:bg-slate-900">
              <iframe
                title={site.title}
                srcDoc={site.htmlCode}
                sandbox="allow-scripts"
                className={`h-[600px] rounded-2xl border border-[var(--border)] bg-white shadow-lg transition-all ${previewWidthClass}`}
              />
            </div>
          ) : (
            <div className="space-y-2 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(site.htmlCode);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1500);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-bold"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copiado!" : "Copiar Código HTML"}
                </button>
              </div>
              <pre className="max-h-[540px] overflow-auto rounded-2xl bg-slate-950 p-4 font-mono-tech text-[11px] text-slate-100">
                {site.htmlCode}
              </pre>
            </div>
          )}

          <div className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 text-xs text-[var(--muted-foreground)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>
                <strong className="text-[var(--foreground)]">Publicação no seu domínio próprio:</strong>{" "}
                baixe o arquivo <code className="font-mono-tech text-[#0b3ba8]">index.html</code> acima e suba na hospedagem do seu domínio.
              </p>
              <button
                type="button"
                onClick={() => setShowDomainGuide((v) => !v)}
                className="cursor-pointer rounded-xl bg-[#f4f8fd] px-3 py-1.5 font-bold text-[#0b3ba8] hover:bg-[#dfeefd]"
              >
                {showDomainGuide ? "Ocultar passos de DNS" : "Ver como apontar meu domínio"}
              </button>
            </div>

            {showDomainGuide && (
              <ol className="list-decimal space-y-1 border-t border-[var(--border)] pt-3 pl-4 text-[11px] leading-relaxed">
                <li>
                  Baixe o arquivo gerado acima e renomeie para <code className="font-mono-tech">index.html</code> dentro de uma pasta.
                </li>
                <li>
                  Suba gratuitamente na <strong>Vercel</strong>, <strong>Netlify</strong>, <strong>Cloudflare Pages</strong> ou no Gerenciador de Arquivos (<code className="font-mono-tech">public_html</code>) da sua hospedagem (Hostinger, Locaweb, Registro.br).
                </li>
                <li>
                  No painel DNS do seu domínio ({customDomain || "seudominio.com.br"}), aponte o registro <code className="font-mono-tech">CNAME</code> ou <code className="font-mono-tech">A</code> conforme indicado pelo provedor e aguarde a propagação SSL. Se precisar de ajuda, fale no WhatsApp <strong>+55 21 98637-7749</strong>.
                </li>
              </ol>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
