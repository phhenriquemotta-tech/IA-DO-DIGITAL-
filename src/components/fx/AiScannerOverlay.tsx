interface AiScannerOverlayProps {
  active: boolean;
  label?: string;
  sublabel?: string;
  variant?: "overlay" | "inline";
  className?: string;
}

/**
 * Scanner de IA em branco puro e azul-caneta.
 * Exibido exclusivamente durante processamentos reais assíncronos da IA.
 */
export function AiScannerOverlay({
  active,
  label = "Processando com I.A...",
  sublabel = "Aguarde a resposta real do servidor.",
  variant = "inline",
  className = "",
}: AiScannerOverlayProps) {
  if (!active) return null;

  const core = (
    <div className="flex flex-col items-center justify-center gap-3 text-center">
      <div className="relative flex h-20 w-20 items-center justify-center">
        {/* Outer rotating luminous ring */}
        <div
          className="ai-scan-ring absolute inset-0 rounded-full border-2 border-transparent"
          style={{
            borderTopColor: "#0b3ba8",
            borderRightColor: "#60a5fa",
            boxShadow: "0 0 18px rgba(59, 130, 246, 0.35)",
          }}
        />
        {/* Inner counter-rotating ring */}
        <div
          className="ai-scan-ring-rev absolute inset-2.5 rounded-full border border-transparent"
          style={{
            borderBottomColor: "#ffffff",
            borderLeftColor: "#3b82f6",
          }}
        />
        {/* Scan viewport */}
        <div className="relative h-10 w-10 overflow-hidden rounded-full border border-[#bfdbfe] bg-gradient-to-br from-[#0b3ba8] via-[#1d4ed8] to-[#081120] shadow-[0_0_20px_rgba(11,59,168,0.45)]">
          <div className="ai-scan-beam absolute inset-x-0 h-3 bg-gradient-to-b from-transparent via-white/80 to-transparent" />
          <div className="flex h-full w-full items-center justify-center">
            <span className="ai-dot-pulse h-2 w-2 rounded-full bg-white shadow-[0_0_10px_#ffffff]" />
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <p className="font-display text-xs font-extrabold tracking-wide text-[#0b3ba8] dark:text-[#bfdbfe]">
          {label}
        </p>
        <p className="text-[11px] text-[#475569] dark:text-slate-300">{sublabel}</p>
        <div className="mx-auto flex items-center justify-center gap-1.5 pt-1">
          <span className="ai-dot-pulse h-1.5 w-1.5 rounded-full bg-[#0b3ba8] dark:bg-[#93c5fd]" />
          <span
            className="ai-dot-pulse h-1.5 w-1.5 rounded-full bg-[#2563eb] dark:bg-[#60a5fa]"
            style={{ animationDelay: "180ms" }}
          />
          <span
            className="ai-dot-pulse h-1.5 w-1.5 rounded-full bg-[#60a5fa] dark:bg-white"
            style={{ animationDelay: "360ms" }}
          />
        </div>
      </div>
    </div>
  );

  if (variant === "overlay") {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`absolute inset-0 z-20 flex items-center justify-center overflow-hidden rounded-[inherit] bg-white/85 backdrop-blur-md dark:bg-[#060b16]/85 ${className}`}
      >
        <div className="ai-scan-beam pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-[#60a5fa]/15 to-transparent" />
        <div className="relative z-10 px-6">{core}</div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`ai-holo-card relative overflow-hidden rounded-3xl px-5 py-5 ${className}`}
    >
      <div className="ai-scan-beam pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-transparent via-[#60a5fa]/18 to-transparent" />
      <div className="relative z-10">{core}</div>
    </div>
  );
}
