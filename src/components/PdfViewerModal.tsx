import { useEffect, useMemo } from "react";
import { Download, ExternalLink, FileText, X } from "lucide-react";
import { downloadBlob } from "../lib/pdf";

interface PdfViewerModalProps {
  blob: Blob | null;
  filename: string;
  title: string;
  onClose: () => void;
}

export function PdfViewerModal({ blob, filename, title, onClose }: PdfViewerModalProps) {
  const blobUrl = useMemo(() => {
    if (!blob) return "";
    return URL.createObjectURL(blob);
  }, [blob]);

  useEffect(() => {
    return () => {
      if (blobUrl) {
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
      }
    };
  }, [blobUrl]);

  useEffect(() => {
    if (!blob) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [blob, onClose]);

  if (!blob) return null;

  const sizeKb = Math.max(1, Math.round(blob.size / 1024));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Visualizador de PDF: ${title}`}
    >
      <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--primary)]">
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate font-display text-sm font-bold text-[var(--foreground)]">
                {title}
              </h3>
              <p className="font-mono-tech truncate text-xs text-[var(--muted-foreground)]">
                {filename} · {sizeKb} KB · PDF real
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <a
              href={blobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border)] px-3.5 py-2 text-xs font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--muted)]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Abrir em nova aba
            </a>
            <button
              type="button"
              onClick={() => downloadBlob(blob, filename)}
              className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90"
            >
              <Download className="h-3.5 w-3.5" />
              Baixar PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar visualizador"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] transition-colors hover:bg-[var(--muted)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative flex-1 bg-slate-200 dark:bg-slate-900">
          <object data={blobUrl} type="application/pdf" className="h-full w-full">
            <iframe
              title={`PDF — ${title}`}
              src={blobUrl}
              className="h-full w-full border-0"
            />
          </object>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--muted)]/50 px-5 py-2.5 text-xs text-[var(--muted-foreground)]">
          <span>
            Se o navegador ou celular não exibir a prévia embutida acima, use{" "}
            <strong className="text-[var(--foreground)]">Abrir em nova aba</strong> ou{" "}
            <strong className="text-[var(--foreground)]">Baixar PDF</strong>.
          </span>
        </div>
      </div>
    </div>
  );
}
