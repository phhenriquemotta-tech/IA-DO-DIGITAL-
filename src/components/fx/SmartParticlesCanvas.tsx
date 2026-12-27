import { useEffect, useRef } from "react";

interface SmartParticlesCanvasProps {
  variant?: "light" | "dark";
  density?: number;
  interactive?: boolean;
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  pulseOffset: number;
  tone: "pen" | "azure" | "sky" | "white";
}

/**
 * Sistema interativo de Partículas Inteligentes em Branco Puro e Azul-Caneta.
 * Nós luminosos com aura suave, conexões dinâmicas e reação ao cursor.
 */
export function SmartParticlesCanvas({
  variant = "light",
  density = 56,
  interactive = true,
  className = "",
}: SmartParticlesCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let particles: Particle[] = [];
    const pointer = { x: -9999, y: -9999, active: false };

    const pickTone = (): Particle["tone"] => {
      const r = Math.random();
      if (variant === "dark") {
        if (r > 0.62) return "white";
        if (r > 0.3) return "sky";
        return "azure";
      }
      if (r > 0.55) return "pen";
      if (r > 0.25) return "azure";
      return "sky";
    };

    const initParticles = () => {
      const areaCount = Math.round((width * height) / 14000);
      const count = Math.max(28, Math.min(density, Math.max(36, areaCount)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.55,
        vy: (Math.random() - 0.5) * 0.55,
        r: variant === "dark" ? 1.8 + Math.random() * 2.8 : 2.1 + Math.random() * 2.9,
        alpha: 0.55 + Math.random() * 0.4,
        pulseOffset: Math.random() * Math.PI * 2,
        tone: pickTone(),
      }));
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initParticles();
    };

    const drawFrame = (time: number, move: boolean) => {
      ctx.clearRect(0, 0, width, height);
      const maxDist = variant === "dark" ? 150 : 142;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (move) {
          p.x += p.vx;
          p.y += p.vy;
          if (interactive && pointer.active) {
            const dx = pointer.x - p.x;
            const dy = pointer.y - p.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 8 && dist < 170) {
              const force = (1 - dist / 170) * 0.028;
              p.x += dx * force;
              p.y += dy * force;
            }
          }
          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;
          if (p.y < -12) p.y = height + 12;
          if (p.y > height + 12) p.y = -12;
        }

        // Connecting lines between nearby particles
        for (let j = i + 1; j < particles.length; j += 1) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxDist) {
            const ratio = 1 - dist / maxDist;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.lineWidth = ratio * (variant === "dark" ? 1.25 : 1.15);
            ctx.strokeStyle =
              variant === "dark"
                ? `rgba(191, 219, 254, ${(ratio * 0.52).toFixed(3)})`
                : `rgba(11, 59, 168, ${(ratio * 0.32).toFixed(3)})`;
            ctx.stroke();
          }
        }

        // Cursor reactive luminous connections
        if (interactive && pointer.active) {
          const pdist = Math.hypot(pointer.x - p.x, pointer.y - p.y);
          if (pdist < 175) {
            const ratio = 1 - pdist / 175;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.lineWidth = 1.2;
            ctx.strokeStyle =
              variant === "dark"
                ? `rgba(255, 255, 255, ${(ratio * 0.65).toFixed(3)})`
                : `rgba(37, 99, 235, ${(ratio * 0.55).toFixed(3)})`;
            ctx.stroke();
          }
        }

        const pulse = 0.85 + Math.sin(time * 0.0028 + p.pulseOffset) * 0.25;
        const radius = p.r * pulse;

        // Soft glowing aura halo
        const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius * 3.8);
        if (variant === "dark") {
          halo.addColorStop(0, `rgba(255, 255, 255, ${(p.alpha * 0.48).toFixed(3)})`);
          halo.addColorStop(0.4, `rgba(96, 165, 250, ${(p.alpha * 0.26).toFixed(3)})`);
          halo.addColorStop(1, "rgba(11, 59, 168, 0)");
        } else {
          halo.addColorStop(0, `rgba(37, 99, 235, ${(p.alpha * 0.32).toFixed(3)})`);
          halo.addColorStop(0.45, `rgba(96, 165, 250, ${(p.alpha * 0.16).toFixed(3)})`);
          halo.addColorStop(1, "rgba(255, 255, 255, 0)");
        }
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius * 3.8, 0, Math.PI * 2);
        ctx.fill();

        // Crisp glowing core
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        if (p.tone === "white") {
          ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha.toFixed(3)})`;
        } else if (p.tone === "sky") {
          ctx.fillStyle =
            variant === "dark"
              ? `rgba(147, 197, 253, ${p.alpha.toFixed(3)})`
              : `rgba(96, 165, 250, ${(p.alpha * 0.92).toFixed(3)})`;
        } else if (p.tone === "azure") {
          ctx.fillStyle = `rgba(37, 99, 235, ${(p.alpha * 0.85).toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(11, 59, 168, ${(p.alpha * 0.88).toFixed(3)})`;
        }
        ctx.fill();
      }
    };

    const tick = (time: number) => {
      if (!document.hidden) {
        drawFrame(time, !prefersReduced);
      }
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ev.clientX - rect.left;
      pointer.y = ev.clientY - rect.top;
      pointer.active =
        pointer.x >= 0 && pointer.x <= width && pointer.y >= 0 && pointer.y <= height;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    resize();
    drawFrame(0, false);
    if (!prefersReduced) {
      rafId = window.requestAnimationFrame(tick);
    }

    const observer = new ResizeObserver(() => {
      resize();
      drawFrame(0, false);
    });
    observer.observe(canvas);

    if (interactive) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("pointerleave", onPointerLeave);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      if (interactive) {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerleave", onPointerLeave);
      }
    };
  }, [variant, density, interactive]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full ${className}`}
    />
  );
}
