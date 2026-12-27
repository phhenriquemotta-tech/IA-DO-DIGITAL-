import { useEffect, useRef } from "react";

interface SmartAudioWavesProps {
  stream?: MediaStream | null;
  active?: boolean;
  height?: number;
  barCount?: number;
  variant?: "light" | "dark";
  className?: string;
}

/**
 * Ondas Inteligentes em branco puro e azul-caneta conectadas ao áudio real
 * via Web Audio AnalyserNode quando um MediaStream ativo é fornecido.
 */
export function SmartAudioWaves({
  stream,
  active = false,
  height = 38,
  barCount = 24,
  variant = "dark",
  className = "",
}: SmartAudioWavesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let audioCtx: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let freqData: Uint8Array<ArrayBuffer> | null = null;

    const hasAudioTrack = Boolean(
      stream && stream.getAudioTracks().some((t) => t.readyState === "live" && t.enabled),
    );

    if (active && hasAudioTrack && stream) {
      try {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtor) {
          audioCtx = new AudioCtor();
          const source = audioCtx.createMediaStreamSource(stream);
          analyser = audioCtx.createAnalyser();
          analyser.fftSize = 128;
          analyser.smoothingTimeConstant = 0.78;
          source.connect(analyser);
          freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        }
      } catch {
        // Fallback to flat baseline if AudioContext cannot start
      }
    }

    const draw = (time: number) => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(80, Math.floor(rect.width));
      const h = Math.max(20, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      ctx.clearRect(0, 0, w, h);
      if (analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
      }

      const gap = 3;
      const barW = Math.max(2, (w - gap * (barCount - 1)) / barCount);

      for (let i = 0; i < barCount; i += 1) {
        let level = 0.14;
        if (analyser && freqData) {
          const bin = Math.min(freqData.length - 1, Math.floor((i / barCount) * freqData.length * 0.75));
          level = Math.max(0.12, freqData[bin] / 255);
        } else if (active && !prefersReduced) {
          const wave = Math.sin(time * 0.005 + i * 0.45) * 0.5 + 0.5;
          level = 0.14 + wave * 0.18;
        }
        const barH = Math.max(4, Math.round(level * (h - 4)));
        const x = i * (barW + gap);
        const y = Math.round((h - barH) / 2);

        const grad = ctx.createLinearGradient(0, y, 0, y + barH);
        if (variant === "dark") {
          grad.addColorStop(0, "#ffffff");
          grad.addColorStop(0.55, "#60a5fa");
          grad.addColorStop(1, "#0b3ba8");
        } else {
          grad.addColorStop(0, "#60a5fa");
          grad.addColorStop(0.5, "#0b3ba8");
          grad.addColorStop(1, "#092f87");
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        const radius = Math.min(barW / 2, 3);
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(x, y, barW, barH, radius);
        } else {
          ctx.rect(x, y, barW, barH);
        }
        ctx.fill();
      }

      if (active && !prefersReduced) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (audioCtx && audioCtx.state !== "closed") {
        void audioCtx.close().catch(() => {});
      }
    };
  }, [stream, active, barCount, variant]);

  return (
    <canvas
      ref={canvasRef}
      style={{ height }}
      aria-label="Ondas de áudio em tempo real"
      className={`block w-full ${className}`}
    />
  );
}
