import { useState } from "react";
import { Repeat2, X } from "lucide-react";
import type { CommunityPost } from "../../types/studio";

interface RepostModalProps {
  post: CommunityPost | null;
  submitting?: boolean;
  onClose: () => void;
  onConfirm: (comment: string) => void;
}

export function RepostModal({ post, submitting = false, onClose, onConfirm }: RepostModalProps) {
  const [comment, setComment] = useState("");
  if (!post) return null;

  const originalAuthor = post.repostAuthorCredit?.name || post.authorName;
  const originalHandle = post.repostAuthorCredit?.handle || post.authorHandle;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060b16]/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="ai-enter-soft relative w-full max-w-md space-y-4 rounded-3xl border border-[#bfdbfe] bg-white p-6 text-[#081120] shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute right-4 top-4 cursor-pointer rounded-xl p-1.5 text-[#64748b] hover:bg-[#f4f8fd]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#dfeefd] text-[#0b3ba8]">
            <Repeat2 className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-display text-base font-extrabold">Repost Digital</h3>
            <p className="text-[11px] text-[#475569]">
              Compartilha no seu perfil e feed mantendo os créditos originais.
            </p>
          </div>
        </div>

        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={3}
          maxLength={600}
          placeholder="Adicione um comentário pessoal ao seu repost (opcional)..."
          className="w-full rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] px-3.5 py-2.5 text-xs text-[#081120] placeholder:text-[#64748b]"
        />

        <div className="rounded-2xl border border-[#dbe6f5] bg-[#f4f8fd] p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#0b3ba8]">
            Crédito original: {originalAuthor} {originalHandle ? `(@${originalHandle})` : ""}
          </p>
          <p className="mt-1 text-xs font-extrabold">{post.title}</p>
          <p className="mt-0.5 line-clamp-2 text-[11px] text-[#475569]">{post.description}</p>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-[#dbe6f5] px-4 py-2 text-xs font-semibold text-[#475569] hover:bg-[#f4f8fd]"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => onConfirm(comment.trim())}
            className="ai-btn-interactive cursor-pointer rounded-xl bg-[#0b3ba8] px-5 py-2 text-xs font-bold text-white disabled:opacity-60"
          >
            {submitting ? "Repostando..." : "Publicar Repost"}
          </button>
        </div>
      </div>
    </div>
  );
}
