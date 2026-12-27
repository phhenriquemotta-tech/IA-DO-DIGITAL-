import {
  Briefcase,
  Compass,
  FileSpreadsheet,
  LayoutTemplate,
  Megaphone,
  Scale,
} from "lucide-react";
import type { StudioToolId } from "../types/studio";
import { DigitalToolPanel } from "./DigitalToolPanel";

interface ToolsViewProps {
  activeMode: string;
  onSelectMode: (mode: string) => void;
  onSaved: (
    kind: Exclude<StudioToolId, "ebook" | "video" | "image"> | "business",
    title: string,
    subtitle: string,
    payload: unknown
  ) => void;
  onOpenPdf: (blob: Blob, filename: string, title: string) => void;
}

const MODES = [
  { id: "Orçamento inteligente", icon: FileSpreadsheet },
  { id: "Criador de briefing", icon: Briefcase },
  { id: "Consultor de serviços", icon: Compass },
  { id: "Comparador", icon: Scale },
  { id: "Consultor de divulgação", icon: Megaphone },
  { id: "Central PH Prompt", icon: LayoutTemplate },
];

export function ToolsView({ activeMode, onSelectMode, onSaved, onOpenPdf }: ToolsViewProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="border-b border-[var(--border)] pb-6">
        <p className="text-xs font-medium text-[var(--primary)]">PH Digital Artes · PH Prompt</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
          Ferramentas Empresariais
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--muted-foreground)]">
          Organize orçamentos, briefings, consultorias e campanhas em documentos completos prontos
          para abrir ou baixar em PDF real — sem limite diário.
        </p>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {MODES.map((m) => {
          const Icon = m.icon;
          const active = activeMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMode(m.id)}
              className={`inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                  : "border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {m.id}
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        <DigitalToolPanel
          tool="business"
          businessMode={activeMode}
          onSaved={onSaved}
          onOpenPdf={onOpenPdf}
        />
      </div>
    </div>
  );
}
