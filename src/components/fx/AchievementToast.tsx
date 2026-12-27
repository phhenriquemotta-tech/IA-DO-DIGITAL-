import { Award, X } from "lucide-react";

export interface UnlockedAchievementItem {
  id: string;
  title: string;
  description: string;
  unlockedAt?: string;
}

interface AchievementToastProps {
  achievements: UnlockedAchievementItem[];
  onDismiss: (id: string) => void;
}

export function AchievementToast({ achievements, onDismiss }: AchievementToastProps) {
  if (achievements.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-5 left-5 z-50 flex w-[min(92vw,340px)] flex-col gap-2"
      aria-live="polite"
    >
      {achievements.map((item) => (
        <div
          key={item.id}
          className="ai-toast-blue pointer-events-auto relative overflow-hidden rounded-2xl border border-[#93c5fd] bg-gradient-to-br from-white via-[#eff6ff] to-[#dbeafe] p-3.5 text-[#081120]"
        >
          <div className="ai-progress-glow absolute inset-x-0 top-0 h-1" />
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0b3ba8] to-[#2563eb] text-white shadow-[0_0_18px_rgba(11,59,168,0.45)]">
              <Award className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#0b3ba8]">
                Conquista desbloqueada
              </p>
              <p className="mt-0.5 font-display text-sm font-extrabold text-[#081120]">
                {item.title}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-[#334155]">{item.description}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(item.id)}
              aria-label="Fechar conquista"
              className="cursor-pointer rounded-lg p-1 text-[#475569] hover:bg-white/80"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
