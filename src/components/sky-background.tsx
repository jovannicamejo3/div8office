"use client";

import { useEffect, useRef } from "react";

type Props = {
  /** Adds slanted rain and the odd soft lightning flash. */
  storm?: boolean;
  theme: "dark" | "light";
  /** Draw one still frame and never animate (prefers-reduced-motion). */
  still?: boolean;
};

type Dust = { x: number; y: number; r: number; v: number; a: number };
type Drop = { x: number; y: number; l: number; v: number };

/**
 * Night-sky backdrop: an orange glow and light rays from the top centre (CSS),
 * plus a canvas of slow drifting dust and optional storm rain. Fixed behind
 * everything and ignores the pointer. Pauses while the tab is hidden.
 */
export function SkyBackground({ storm = false, theme, still = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const particles = useRef<{ dust: Dust[]; rain: Drop[] } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    particles.current ??= {
      dust: Array.from({ length: 90 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: Math.random() * 1.4 + 0.3,
        v: Math.random() * 0.00015 + 0.00004,
        a: Math.random() * 0.6 + 0.2,
      })),
      rain: Array.from({ length: 260 }, () => ({
        x: Math.random(),
        y: Math.random(),
        l: Math.random() * 14 + 10,
        v: Math.random() * 0.012 + 0.012,
      })),
    };
    const { dust, rain } = particles.current;
    const light = theme === "light";

    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let frame = 0;
    const draw = (move: boolean) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = light ? "rgba(120,90,60,.35)" : "rgba(255,220,180,.7)";
      for (const p of dust) {
        if (move) {
          p.y -= p.v;
          if (p.y < 0) p.y = 1;
        }
        ctx.globalAlpha = p.a;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (storm) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = light ? "rgba(60,70,90,.3)" : "rgba(190,205,230,.32)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const d of rain) {
          if (move) {
            d.y += d.v;
            d.x -= d.v * 0.18;
            if (d.y > 1) {
              d.y = -0.05;
              d.x = Math.random() * 1.1;
            }
          }
          const x = d.x * w;
          const y = d.y * h;
          ctx.moveTo(x, y);
          ctx.lineTo(x - d.l * 0.18, y + d.l);
        }
        ctx.stroke();
        // Soft lightning, rare and never in still mode.
        const flash = flashRef.current;
        if (move && flash && Math.random() < 0.002) {
          flash.style.transition = "none";
          flash.style.opacity = light ? "0.25" : "0.18";
          requestAnimationFrame(() => {
            flash.style.transition = "opacity .6s";
            flash.style.opacity = "0";
          });
        }
      }
      ctx.globalAlpha = 1;
    };

    const loop = () => {
      draw(true);
      frame = requestAnimationFrame(loop);
    };
    const onVisibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden && !still) frame = requestAnimationFrame(loop);
    };
    const onResize = () => {
      resize();
      if (still) draw(false);
    };

    if (still) draw(false);
    else frame = requestAnimationFrame(loop);
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [storm, theme, still]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden [contain:strict]">
      <div className="absolute inset-0 bg-[radial-gradient(60%_45%_at_50%_-8%,rgba(255,130,0,.22),transparent_70%),radial-gradient(40%_60%_at_50%_0,rgba(255,255,255,.05),transparent_70%)]" />
      <div className="absolute inset-x-0 -top-[10%] h-[80vh] bg-[repeating-conic-gradient(from_170deg_at_50%_-10%,transparent_0_3deg,rgba(255,170,80,.05)_3deg_5deg,transparent_5deg_9deg)] [mask-image:radial-gradient(70%_90%_at_50%_0,#000,transparent_75%)] light:opacity-60" />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div ref={flashRef} className="absolute inset-0 bg-white opacity-0" />
    </div>
  );
}
