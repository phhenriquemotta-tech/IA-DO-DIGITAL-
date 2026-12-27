import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, CopyPlus, Edit3, FolderKanban, Plus, Search, Trash2 } from "lucide-react";
import type {
  EstudoProjectRecord,
  ProjectCategoryId,
  UnifiedProjectRecord,
} from "../types/studio";
import { deleteEstudoProject, listEstudoProjects, saveEstudoProject } from "../lib/projectStorage";

interface ProjectsViewProps {
  ownerId: string;
  projects: UnifiedProjectRecord[];
  onRenameProject: (id: string, nextName: string) => void;
  onDuplicateProject: (record: UnifiedProjectRecord) => void;
  onDeleteProject: (id: string) => void;
  onOpenProject: (record: UnifiedProjectRecord) => void;
  onOpenEstudoProject: (record: EstudoProjectRecord) => void;
  onQuickCreate: (target: "studio" | "sites" | "estudo" | "ai_central") => void;
}

const CATEGORY_TABS: Array<{ id: "all" | ProjectCategoryId; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "imagens", label: "Imagens" },
  { id: "videos", label: "Vídeos" },
  { id: "sites", label: "Sites" },
  { id: "capas", label: "Capas" },
  { id: "textos", label: "Textos" },
  { id: "documentos", label: "Documentos" },
  { id: "edicao", label: "Projetos de Edição" },
  { id: "outros", label: "Outros Arquivos" },
];

export function ProjectsView({
  ownerId,
  projects,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onOpenProject,
  onOpenEstudoProject,
  onQuickCreate,
}: ProjectsViewProps) {
  const [category, setCategory] = useState<"all" | ProjectCategoryId>("all");
  const [search, setSearch] = useState("");
  const [estudoRecords, setEstudoRecords] = useState<EstudoProjectRecord[]>([]);
  const [renamingId, setRenamingId] = useState("");
  const [renameText, setRenameText] = useState("");

  useEffect(() => {
    void listEstudoProjects(ownerId).then(setEstudoRecords);
  }, [ownerId]);

  const combined = useMemo(() => {
    const q = search.trim().toLowerCase();
    const unified = projects.filter((p) => {
      const catOk = category === "all" || p.category === category;
      const textOk = !q || p.name.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q);
      return catOk && textOk;
    });
    const estudoMapped = estudoRecords.filter((e) => {
      const catMatch =
        category === "all" ||
        category === "edicao" ||
        (category === "videos" && e.kind === "video") ||
        (category === "imagens" && e.kind === "photo");
      const textOk = !q || e.name.toLowerCase().includes(q);
      return catMatch && textOk;
    });
    return { unified, estudoMapped };
  }, [projects, estudoRecords, category, search]);

  const handleRenameEstudo = async (rec: EstudoProjectRecord, newName: string) => {
    const updated = { ...rec, name: newName, updatedAt: new Date().toISOString() };
    await saveEstudoProject(updated);
    setEstudoRecords(await listEstudoProjects(ownerId));
  };

  const handleDuplicateEstudo = async (rec: EstudoProjectRecord) => {
    const clone: EstudoProjectRecord = {
      ...rec,
      id: `${rec.kind}-${Date.now()}`,
      name: `${rec.name} (Cópia)`,
      updatedAt: new Date().toISOString(),
    };
    await saveEstudoProject(clone);
    setEstudoRecords(await listEstudoProjects(ownerId));
  };

  const handleDeleteEstudo = async (id: string) => {
    await deleteEstudoProject(id);
    setEstudoRecords(await listEstudoProjects(ownerId));
  };

  const totalCount = combined.unified.length + combined.estudoMapped.length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#0b3ba8]">
            ESPAÇO DE TRABALHO · RASCUNHOS E EDIÇÕES
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
            Meus Projetos
          </h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Continue editando suas criações de imagens, vídeos, sites, capas, textos e projetos do Estudo Digital a qualquer momento.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onQuickCreate("studio")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-3.5 py-2 text-xs font-bold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Criação Digital
          </button>
          <button
            type="button"
            onClick={() => onQuickCreate("sites")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 py-2 text-xs font-bold"
          >
            <Plus className="h-3.5 w-3.5 text-[#0b3ba8]" /> Novo Site
          </button>
          <button
            type="button"
            onClick={() => onQuickCreate("estudo")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 py-2 text-xs font-bold"
          >
            <Plus className="h-3.5 w-3.5 text-[#0b3ba8]" /> Estudo Digital
          </button>
        </div>
      </div>

      {/* Category tabs & search */}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                category === tab.id
                  ? "bg-[#0b3ba8] text-white"
                  : "border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted-foreground)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar projeto..."
            className="w-full rounded-full border border-[var(--border)] bg-[var(--card)] py-2 pl-9 pr-4 text-xs focus:border-[#0b3ba8] focus:outline-none"
          />
        </div>
      </div>

      {totalCount === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-[var(--border)] bg-[var(--card)] p-12 text-center">
          <FolderKanban className="mx-auto h-10 w-10 text-[#0b3ba8]/60" />
          <h2 className="mt-3 font-display text-lg font-bold text-[var(--foreground)]">
            Nenhum projeto nesta categoria ainda
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-[var(--muted-foreground)]">
            Qualquer imagem, vídeo, site, ebook ou edição criada fica registrada aqui para você continuar trabalhando depois.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {combined.estudoMapped.map((rec) => (
            <div
              key={`estudo-${rec.id}`}
              className="ai-card-glow flex flex-col justify-between rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5"
            >
              <div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono-tech font-bold uppercase text-[#0b3ba8]">
                    Estudo · {rec.kind === "photo" ? "Edição de Foto" : "Edição de Vídeo"}
                  </span>
                  <span className="font-mono-tech text-[var(--muted-foreground)]">
                    {new Date(rec.updatedAt).toLocaleDateString("pt-BR")}
                  </span>
                </div>
                {renamingId === rec.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (renameText.trim()) void handleRenameEstudo(rec, renameText.trim());
                      setRenamingId("");
                    }}
                    className="mt-2 flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={renameText}
                      onChange={(e) => setRenameText(e.target.value)}
                      className="flex-1 rounded-lg border border-[#0b3ba8] bg-[var(--background)] px-2.5 py-1 text-xs text-[var(--foreground)]"
                    />
                    <button type="submit" className="cursor-pointer rounded-lg bg-[#0b3ba8] px-2.5 py-1 text-xs font-bold text-white">
                      OK
                    </button>
                  </form>
                ) : (
                  <h3 className="mt-2 font-display text-base font-bold text-[var(--foreground)]">{rec.name}</h3>
                )}
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-3">
                <button
                  type="button"
                  onClick={() => onOpenEstudoProject(rec)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0b3ba8] px-3 py-1.5 text-xs font-bold text-white"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" /> Continuar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRenamingId(rec.id);
                    setRenameText(rec.name);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-semibold"
                >
                  <Edit3 className="h-3 w-3" /> Renomear
                </button>
                <button
                  type="button"
                  onClick={() => void handleDuplicateEstudo(rec)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-semibold"
                >
                  <CopyPlus className="h-3 w-3" /> Duplicar
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteEstudo(rec.id)}
                  className="ml-auto inline-flex cursor-pointer items-center rounded-lg p-1.5 text-[var(--muted-foreground)] hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}

          {combined.unified.map((proj) => (
            <div
              key={proj.id}
              className="ai-card-glow flex flex-col justify-between rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5"
            >
              <div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono-tech font-bold uppercase text-[#0b3ba8]">{proj.category}</span>
                  <span className="font-mono-tech text-[var(--muted-foreground)]">
                    Modificado: {new Date(proj.updatedAt).toLocaleDateString("pt-BR")}
                  </span>
                </div>
                {renamingId === proj.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (renameText.trim()) onRenameProject(proj.id, renameText.trim());
                      setRenamingId("");
                    }}
                    className="mt-2 flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={renameText}
                      onChange={(e) => setRenameText(e.target.value)}
                      className="flex-1 rounded-lg border border-[#0b3ba8] bg-[var(--background)] px-2.5 py-1 text-xs text-[var(--foreground)]"
                    />
                    <button type="submit" className="cursor-pointer rounded-lg bg-[#0b3ba8] px-2.5 py-1 text-xs font-bold text-white">
                      OK
                    </button>
                  </form>
                ) : (
                  <h3 className="mt-2 font-display text-base font-bold text-[var(--foreground)]">{proj.name}</h3>
                )}
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">{proj.subtitle}</p>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-3">
                <button
                  type="button"
                  onClick={() => onOpenProject(proj)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0b3ba8] px-3 py-1.5 text-xs font-bold text-white"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" /> Abrir
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRenamingId(proj.id);
                    setRenameText(proj.name);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-semibold"
                >
                  <Edit3 className="h-3 w-3" /> Renomear
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicateProject(proj)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-semibold"
                >
                  <CopyPlus className="h-3 w-3" /> Duplicar
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteProject(proj.id)}
                  className="ml-auto inline-flex cursor-pointer items-center rounded-lg p-1.5 text-[var(--muted-foreground)] hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
