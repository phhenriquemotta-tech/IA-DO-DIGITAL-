import { useEffect, useState } from "react";
import {
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Film,
  FolderOpen,
  KeyRound,
  Lock,
  MessageCircle,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import type {
  BrandKitData,
  EstudoProjectRecord,
  HandoffMediaPayload,
  LibraryItem,
  PhotoProjectData,
  UserAccountState,
  VideoEditorProjectData,
} from "../types/studio";
import {
  deleteEstudoProject,
  listEstudoProjects,
  saveEstudoProject,
} from "../lib/projectStorage";
import { safeFetchJson } from "../lib/api";
import { PhotoStudioEditor } from "./PhotoStudioEditor";
import { VideoTimelineEditor } from "./VideoTimelineEditor";

interface EstudoDigitalViewProps {
  account: UserAccountState;
  ownerId: string;
  library: LibraryItem[];
  brandKits: BrandKitData[];
  pendingPhotoHandoff: HandoffMediaPayload | null;
  pendingVideoEditorHandoff: HandoffMediaPayload | null;
  onConsumePhotoHandoff: () => void;
  onConsumeVideoEditorHandoff: () => void;
  onSaveToLibrary: (item: LibraryItem) => void;
  onRefreshAccount: () => Promise<void>;
  onNavigateAccount: () => void;
}

type EstudoSubTab = "photo" | "video" | "projects";

export function EstudoDigitalView({
  account,
  ownerId,
  library,
  brandKits,
  pendingPhotoHandoff,
  pendingVideoEditorHandoff,
  onConsumePhotoHandoff,
  onConsumeVideoEditorHandoff,
  onSaveToLibrary,
  onRefreshAccount,
  onNavigateAccount,
}: EstudoDigitalViewProps) {
  const [tab, setTab] = useState<EstudoSubTab>(() =>
    pendingVideoEditorHandoff ? "video" : "photo",
  );
  const [projects, setProjects] = useState<EstudoProjectRecord[]>([]);
  const [activePhotoProject, setActivePhotoProject] = useState<PhotoProjectData | null>(null);
  const [activeVideoProject, setActiveVideoProject] = useState<VideoEditorProjectData | null>(null);
  const [activationCode, setActivationCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [redeemFeedback, setRedeemFeedback] = useState("");
  const [renamingId, setRenamingId] = useState("");
  const [renameValue, setRenameValue] = useState("");
  const [copiedPix, setCopiedPix] = useState(false);

  // Módulo estritamente pago avulso fora dos planos: só libera se estiver ativo
  const hasAccess = Boolean(account.estudoDigitalActive);

  const refreshProjects = async () => {
    const list = await listEstudoProjects(ownerId);
    setProjects(list);
  };

  useEffect(() => {
    void refreshProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId]);

  useEffect(() => {
    if (pendingPhotoHandoff && pendingPhotoHandoff.target === "photo_studio") {
      setTab("photo");
    } else if (pendingVideoEditorHandoff && pendingVideoEditorHandoff.target === "video_editor") {
      setTab("video");
    }
  }, [pendingPhotoHandoff, pendingVideoEditorHandoff]);

  const handleSavePhotoProject = async (proj: PhotoProjectData) => {
    const record: EstudoProjectRecord = {
      id: proj.id,
      ownerId,
      kind: "photo",
      name: proj.name,
      updatedAt: proj.updatedAt,
      thumbnailDataUrl: proj.thumbnailDataUrl,
      data: proj,
    };
    await saveEstudoProject(record);
    await refreshProjects();
  };

  const handleSaveVideoProject = async (proj: VideoEditorProjectData) => {
    const record: EstudoProjectRecord = {
      id: proj.id,
      ownerId,
      kind: "video",
      name: proj.name,
      updatedAt: proj.updatedAt,
      thumbnailDataUrl: proj.thumbnailDataUrl,
      data: proj,
    };
    await saveEstudoProject(record);
    await refreshProjects();
  };

  const handleDuplicateRecord = async (rec: EstudoProjectRecord) => {
    const newId = `${rec.kind}-proj-${Date.now()}`;
    const cloned: EstudoProjectRecord = {
      ...rec,
      id: newId,
      name: `${rec.name} (Cópia)`,
      updatedAt: new Date().toISOString(),
      data: {
        ...rec.data,
        id: newId,
        name: `${rec.name} (Cópia)`,
        updatedAt: new Date().toISOString(),
      },
    };
    await saveEstudoProject(cloned);
    await refreshProjects();
  };

  const handleRenameSubmit = async (rec: EstudoProjectRecord) => {
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenamingId("");
      return;
    }
    const updated: EstudoProjectRecord = {
      ...rec,
      name: trimmed,
      updatedAt: new Date().toISOString(),
      data: { ...rec.data, name: trimmed, updatedAt: new Date().toISOString() },
    };
    await saveEstudoProject(updated);
    setRenamingId("");
    await refreshProjects();
  };

  const handleDeleteRecord = async (id: string) => {
    await deleteEstudoProject(id);
    await refreshProjects();
  };

  const handleRedeemCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activationCode.trim()) return;
    setRedeeming(true);
    setRedeemFeedback("");
    try {
      const res = await safeFetchJson<{ message: string }>("/api/codes/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: activationCode.trim() }),
      });
      setRedeemFeedback(res.message || "Código ativado com sucesso!");
      setActivationCode("");
      await onRefreshAccount();
    } catch (err) {
      setRedeemFeedback(err instanceof Error ? err.message : "Erro ao validar código de ativação.");
    } finally {
      setRedeeming(false);
    }
  };

  const whatsappSubscribeUrl = `https://wa.me/5521986377749?text=${encodeURIComponent(
    `Olá! Quero assinar o ESTUDO DIGITAL (R$ 19,90/mês) na plataforma A I.A DO DIGITAL.${
      account.user?.email ? ` Meu e-mail de cadastro: ${account.user.email}` : ""
    }`,
  )}`;

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[#e4ebf5] bg-white p-6 shadow-xs lg:flex-row lg:items-center">
        <div>
          <p className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#0b3ba8]">
            ÁREA DE EDIÇÃO PROFISSIONAL · ESTUDO DIGITAL
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-[#081120] sm:text-3xl">
            Estúdio de Fotografia & Vídeo Manual
          </h1>
          <p className="mt-1 text-sm text-[#5b6d87]">
            Camadas, ajustes de cor, recorte, remoção de fundo, timeline multicamada, legendas IA e exportação em alta resolução.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("photo")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold ${
              tab === "photo" ? "bg-[#0b3ba8] text-white" : "border border-[#dbe6f5] bg-white text-[#081120]"
            }`}
          >
            <Camera className="h-4 w-4" />
            Estúdio de Fotografia
          </button>
          <button
            type="button"
            onClick={() => setTab("video")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold ${
              tab === "video" ? "bg-[#0b3ba8] text-white" : "border border-[#dbe6f5] bg-white text-[#081120]"
            }`}
          >
            <Film className="h-4 w-4" />
            Estúdio de Vídeo
          </button>
          <button
            type="button"
            onClick={() => setTab("projects")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold ${
              tab === "projects" ? "bg-[#0b3ba8] text-white" : "border border-[#dbe6f5] bg-white text-[#081120]"
            }`}
          >
            <FolderOpen className="h-4 w-4" />
            Meus Projetos ({projects.length})
          </button>
        </div>
      </div>

      {/* Separate Subscription Gate when ESTUDO DIGITAL is not active */}
      {!hasAccess && tab !== "projects" ? (
        <div className="overflow-hidden rounded-3xl border-2 border-red-500/80 bg-white shadow-2xl">
          {/* Faixa superior de bloqueio de segurança */}
          <div className="flex items-center justify-between border-b border-red-200 bg-red-50 px-6 py-3.5 text-red-800">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-red-600 shrink-0" />
              <span className="font-mono-tech text-xs font-bold uppercase tracking-wider">
                ACESSO BLOQUEADO · PROCEDIMENTO DE PAGAMENTO OBRIGATÓRIO
              </span>
            </div>
            <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
              Pago Avulso
            </span>
          </div>

          <div className="p-6 sm:p-10">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
              <div className="space-y-4 lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-xl bg-red-100 px-3.5 py-1.5 text-xs font-bold text-red-800">
                  <Lock className="h-4 w-4 text-red-600" />
                  {account.estudoDigitalExpired
                    ? "Assinatura ESTUDO DIGITAL Expirada"
                    : "Módulo Exclusivamente Pago Avulso (Fora dos Planos)"}
                </div>
                <h2 className="font-display text-3xl font-extrabold tracking-tight text-[#081120]">
                  Estudo Digital <span className="text-[#0b3ba8]">— R$ 19,90/mês</span>
                </h2>
                <div className="inline-flex items-center gap-2 rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3.5 py-1.5 font-mono-tech text-xs font-bold text-[#0b3ba8]">
                  Complexidade Média — Editores Manuais de Foto & Vídeo Multicamada
                </div>
                <p className="text-sm leading-relaxed text-[#475569]">
                  {account.estudoDigitalExpired
                    ? "Sua licença do ESTUDO DIGITAL venceu. Os editores estão bloqueados até a confirmação do pagamento de renovação avulsa. Seus projetos em Meus Projetos continuam preservados."
                    : "O ESTUDO DIGITAL é uma suíte independente de edição manual de fotografias e vídeos. Este módulo não é gratuito e não está incluso nos planos básicos: é obrigatório realizar o pagamento antes de utilizar."}
                </p>

                {/* Procedimento de pagamento passo a passo */}
                <div className="rounded-2xl border border-[#e4ebf5] bg-[#f8fafc] p-4 text-xs">
                  <p className="font-display font-extrabold text-[#081120]">Procedimento obrigatório de liberação:</p>
                  <ol className="mt-2.5 space-y-2 text-[#475569]">
                    <li className="flex items-start gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0b3ba8] text-[10px] font-bold text-white">1</span>
                      <span>Solicite o pagamento do Estudo Digital (R$ 19,90) no WhatsApp oficial.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0b3ba8] text-[10px] font-bold text-white">2</span>
                      <span>Efetue o pagamento via PIX (chave 21986377749) ou cartão com nossa equipe.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0b3ba8] text-[10px] font-bold text-white">3</span>
                      <span>Receba seu <strong>Código de Ativação</strong> individual.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0b3ba8] text-[10px] font-bold text-white">4</span>
                      <span>Digite o código no campo ao lado e desbloqueie o acesso imediatamente!</span>
                    </li>
                  </ol>
                </div>

                <ul className="grid gap-2 text-xs text-[#334155] sm:grid-cols-2">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0b3ba8]" />
                    Estúdio de Fotografia com camadas e ajustes avançados
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0b3ba8]" />
                    Estúdio de Vídeo multicamada com legendas e .WebM 4K
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0b3ba8]" />
                    Remoção de fundo, pincel e retoque profissional
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0b3ba8]" />
                    Cofre Meus Projetos privado vinculado à sua conta
                  </li>
                </ul>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <a
                    href={whatsappSubscribeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3.5 text-xs font-bold uppercase tracking-wide text-white shadow-md hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Pagar e Liberar no WhatsApp (R$ 19,90)
                  </a>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText("21986377749");
                        setCopiedPix(true);
                        setTimeout(() => setCopiedPix(false), 2500);
                      } catch {}
                    }}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-[#dbe6f5] bg-white px-4 py-3.5 text-xs font-bold text-[#081120] hover:bg-[#f4f8fd]"
                  >
                    {copiedPix ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4 text-[#0b3ba8]" />}
                    {copiedPix ? "Chave PIX copiada!" : "Copiar Chave PIX (Telefone)"}
                  </button>
                  {!account.authenticated && (
                    <button
                      type="button"
                      onClick={onNavigateAccount}
                      className="cursor-pointer rounded-2xl border border-[#dbe6f5] bg-white px-4 py-3.5 text-xs font-bold text-[#081120]"
                    >
                      Entrar / Criar Conta
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-3xl border-2 border-[#0b3ba8] bg-[#f8fbff] p-6 lg:col-span-5 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#dfeefd] text-[#0b3ba8]">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-extrabold text-[#081120]">
                      Já efetuou o pagamento?
                    </h3>
                    <p className="text-[11px] text-[#5b6d87]">Digite o código recebido no WhatsApp</p>
                  </div>
                </div>

                <form onSubmit={handleRedeemCode} className="mt-5 space-y-3">
                  <label className="block text-[11px] font-bold text-[#475569]">
                    Código de Ativação do Estudo Digital:
                  </label>
                  <input
                    type="text"
                    value={activationCode}
                    onChange={(e) => setActivationCode(e.target.value.toUpperCase())}
                    placeholder="EX.: PH-ESTUDO-123456"
                    className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3.5 py-3 font-mono-tech text-xs font-bold text-[#081120] uppercase placeholder:font-normal placeholder:normal-case placeholder:text-[#7c8da6] focus:border-[#0b3ba8] focus:outline-none focus:ring-2 focus:ring-[#0b3ba8]/20"
                  />
                  <button
                    type="submit"
                    disabled={redeeming || !activationCode.trim()}
                    className="w-full cursor-pointer rounded-xl bg-[#0b3ba8] py-3 text-xs font-bold uppercase tracking-wide text-white hover:bg-[#092f87] disabled:opacity-50"
                  >
                    {redeeming ? "Validando código..." : "Desbloquear Estudo Digital"}
                  </button>
                </form>
                {redeemFeedback && (
                  <p className="mt-3 rounded-xl border border-[#dbe6f5] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0b3ba8]">
                    {redeemFeedback}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Unlocked Studio Workspaces */}
      {hasAccess && tab === "photo" && (
        <PhotoStudioEditor
          initialProject={activePhotoProject}
          pendingHandoff={pendingPhotoHandoff}
          library={library}
          brandKits={brandKits}
          onConsumeHandoff={onConsumePhotoHandoff}
          onSaveProject={handleSavePhotoProject}
          onSaveToLibrary={(title, subtitle, payload) =>
            onSaveToLibrary({
              id: `lib-photo-${Date.now()}`,
              kind: "photo_edit",
              title,
              subtitle,
              createdAt: new Date().toISOString(),
              payload,
            })
          }
        />
      )}

      {hasAccess && tab === "video" && (
        <VideoTimelineEditor
          initialProject={activeVideoProject}
          pendingHandoff={pendingVideoEditorHandoff}
          library={library}
          brandKits={brandKits}
          onConsumeHandoff={onConsumeVideoEditorHandoff}
          onSaveProject={handleSaveVideoProject}
          onSaveToLibrary={(title, subtitle, payload) =>
            onSaveToLibrary({
              id: `lib-video-edit-${Date.now()}`,
              kind: "video_edit",
              title,
              subtitle,
              createdAt: new Date().toISOString(),
              payload,
            })
          }
        />
      )}

      {/* MEUS PROJETOS Vault (Always visible so saved projects are preserved even on lock/expiry) */}
      {tab === "projects" && (
        <div className="space-y-4 rounded-3xl border border-[#e4ebf5] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#081120]">
                Meus Projetos ({projects.length})
              </h2>
              <p className="text-xs text-[#5b6d87]">
                Cofre privado de projetos do ESTUDO DIGITAL isolado para este usuário.
              </p>
            </div>
            {hasAccess && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActivePhotoProject(null);
                    setTab("photo");
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#dfeefd] px-3 py-2 text-xs font-bold text-[#0b3ba8]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Novo Projeto Foto
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveVideoProject(null);
                    setTab("video");
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#0b3ba8] px-3 py-2 text-xs font-bold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Novo Projeto Vídeo
                </button>
              </div>
            )}
          </div>

          {projects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#dbe6f5] p-10 text-center text-sm text-[#5b6d87]">
              Nenhum projeto salvo ainda em Meus Projetos. Crie no Estúdio de Fotografia ou Estúdio de Vídeo e clique em "Salvar Projeto".
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((rec) => (
                <div
                  key={rec.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#e4ebf5] bg-[#f8fbff] p-4"
                >
                  <div>
                    {rec.thumbnailDataUrl ? (
                      <img
                        src={rec.thumbnailDataUrl}
                        alt={rec.name}
                        className="mb-3 h-36 w-full rounded-xl object-cover bg-slate-200"
                      />
                    ) : (
                      <div className="mb-3 flex h-36 w-full items-center justify-center rounded-xl bg-[#dfeefd]/50 text-[#0b3ba8]">
                        {rec.kind === "photo" ? <Camera className="h-8 w-8" /> : <Film className="h-8 w-8" />}
                      </div>
                    )}

                    <p className="font-mono-tech text-[10px] font-bold uppercase text-[#0b3ba8]">
                      {rec.kind === "photo" ? "Projeto Fotografia" : "Projeto Vídeo"}
                    </p>
                    {renamingId === rec.id ? (
                      <div className="mt-1 flex gap-1.5">
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          className="min-w-0 flex-1 rounded-lg border border-[#0b3ba8] bg-white px-2 py-1 text-xs font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => void handleRenameSubmit(rec)}
                          className="cursor-pointer rounded-lg bg-[#0b3ba8] px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          OK
                        </button>
                      </div>
                    ) : (
                      <h3 className="mt-0.5 truncate font-display text-base font-bold text-[#081120]">
                        {rec.name}
                      </h3>
                    )}
                    <p className="mt-0.5 text-[11px] text-[#5b6d87]">
                      Atualizado em {new Date(rec.updatedAt).toLocaleDateString("pt-BR")}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-1.5">
                    {hasAccess ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (rec.kind === "photo") {
                            setActivePhotoProject(rec.data as PhotoProjectData);
                            setTab("photo");
                          } else {
                            setActiveVideoProject(rec.data as VideoEditorProjectData);
                            setTab("video");
                          }
                        }}
                        className="cursor-pointer rounded-xl bg-[#0b3ba8] px-3 py-1.5 text-xs font-bold text-white"
                      >
                        Abrir Editor
                      </button>
                    ) : (
                      <span className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#5b6d87]">
                        Preservado (bloqueado)
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(rec.id);
                        setRenameValue(rec.name);
                      }}
                      title="Renomear"
                      className="cursor-pointer rounded-xl border border-[#dbe6f5] bg-white p-1.5 text-[#334155]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDuplicateRecord(rec)}
                      title="Duplicar"
                      className="cursor-pointer rounded-xl border border-[#dbe6f5] bg-white p-1.5 text-[#334155]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteRecord(rec.id)}
                      title="Excluir"
                      className="cursor-pointer rounded-xl border border-red-200 bg-white p-1.5 text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
