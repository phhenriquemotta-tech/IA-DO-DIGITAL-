import { STUDIO_IMAGE_PATHS } from "../../types/studio";

interface AnimatedBrandLogoProps {
  size?: "sm" | "md" | "lg";
  subtitle?: string;
}

export function AnimatedBrandLogo({
  size = "md",
  subtitle = "Ecossistema Inteligente",
}: AnimatedBrandLogoProps) {
  const dim =
    size === "lg" ? "h-16 w-16" : size === "sm" ? "h-9 w-9" : "h-12 w-12";
  const ringDim =
    size === "lg" ? "h-20 w-20" : size === "sm" ? "h-11 w-11" : "h-14 w-14";

  return (
    <div className="inline-flex items-center gap-3">
      <div className="relative flex items-center justify-center">
        <span
          aria-hidden="true"
          className={`ai-logo-pulse absolute ${ringDim} rounded-full border border-[#60a5fa]/60 bg-gradient-to-tr from-[#0b3ba8]/15 via-white/30 to-[#60a5fa]/25 blur-[1px]`}
        />
        <span
          className={`relative inline-flex ${dim} items-center justify-center overflow-hidden rounded-full border-2 border-[#bfdbfe] bg-white shadow-[0_0_22px_rgba(11,59,168,0.28)]`}
        >
          <img
            src={STUDIO_IMAGE_PATHS.mascot}
            alt="Logo I.A DO DIGITAL"
            referrerPolicy="no-referrer"
            className="h-full w-full scale-[1.75] object-cover object-[50%_33%]"
          />
        </span>
      </div>
      <div className="leading-tight">
        <p className="font-display text-sm font-extrabold tracking-tight text-[#081120] dark:text-white">
          I.A DO DIGITAL
        </p>
        {subtitle && (
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0b3ba8] dark:text-[#93c5fd]">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
