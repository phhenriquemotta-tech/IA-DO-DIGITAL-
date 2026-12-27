import { useEffect, useState } from "react";

interface TypewriterTextProps {
  text: string;
  animate?: boolean;
  speedCharsPerTick?: number;
  className?: string;
}

/**
 * Efeito sutil de digitação respeitando o texto real recebido da IA.
 */
export function TypewriterText({
  text,
  animate = true,
  speedCharsPerTick = 8,
  className = "",
}: TypewriterTextProps) {
  const [shown, setShown] = useState(animate ? 0 : text.length);

  useEffect(() => {
    if (!animate) {
      setShown(text.length);
      return;
    }
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || text.length === 0) {
      setShown(text.length);
      return;
    }

    setShown(0);
    const interval = window.setInterval(() => {
      setShown((prev) => {
        if (prev >= text.length) {
          window.clearInterval(interval);
          return prev;
        }
        return Math.min(text.length, prev + speedCharsPerTick);
      });
    }, 18);

    return () => window.clearInterval(interval);
  }, [text, animate, speedCharsPerTick]);

  return (
    <span className={className}>
      {text.slice(0, shown)}
      {animate && shown < text.length && (
        <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse rounded-xs bg-[#0b3ba8] align-middle dark:bg-[#60a5fa]" />
      )}
    </span>
  );
}
