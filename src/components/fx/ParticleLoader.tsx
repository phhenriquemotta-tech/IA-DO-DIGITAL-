interface ParticleLoaderProps {
  label?: string;
  size?: "sm" | "md";
}

export function ParticleLoader({ label = "Carregando...", size = "md" }: ParticleLoaderProps) {
  const dot = size === "sm" ? "h-1.5 w-1.5" : "h-2 w-2";
  return (
    <div className="inline-flex items-center gap-2.5" role="status" aria-live="polite">
      <div className="flex items-center gap-1">
        <span className={`ai-dot-pulse ${dot} rounded-full bg-[#0b3ba8] dark:bg-[#93c5fd]`} />
        <span
          className={`ai-dot-pulse ${dot} rounded-full bg-[#2563eb] dark:bg-[#60a5fa]`}
          style={{ animationDelay: "160ms" }}
        />
        <span
          className={`ai-dot-pulse ${dot} rounded-full bg-[#60a5fa] dark:bg-white`}
          style={{ animationDelay: "320ms" }}
        />
      </div>
      {label && (
        <span className="text-xs font-semibold text-[#0b3ba8] dark:text-[#bfdbfe]">{label}</span>
      )}
    </div>
  );
}
