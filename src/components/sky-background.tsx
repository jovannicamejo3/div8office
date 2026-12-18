"use client";

import { useEffect, useRef } from "react";

type Props = {
  theme: "dark" | "light";
  /** Draw one still frame and never animate (prefers-reduced-motion). */
  still?: boolean;
};

type Dust = { x: number; y: number; r: number; v: number; a: number };

/**
 * Night-sky backdrop: an orange glow and light rays from the top centre (CSS),
 * plus a canvas of slow drifting dust. Fixed behind everything, ignores the
 * pointer, pauses while the tab is hidden, and draws one still frame when the
 * visitor prefers reduced motion.
 */
export function SkyBackground({ theme, still = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particles = useRef<Dust[] | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    particles.current ??= Array.from({ length: 90 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 1.4 + 0.3,
      v: Math.random() * 0.00015 + 0.00004,
      a: Math.random() * 0.6 + 0.2,
    }));
    const dust = particles.current;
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
  }, [theme, still]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden [contain:strict]">
      <div className="absolute inset-0 bg-[radial-gradient(60%_45%_at_50%_-8%,rgba(255,130,0,.22),transparent_70%),radial-gradient(40%_60%_at_50%_0,rgba(255,255,255,.05),transparent_70%)]" />
      <div className="absolute inset-x-0 -top-[10%] h-[80vh] bg-[repeating-conic-gradient(from_170deg_at_50%_-10%,transparent_0_3deg,rgba(255,170,80,.05)_3deg_5deg,transparent_5deg_9deg)] [mask-image:radial-gradient(70%_90%_at_50%_0,#000,transparent_75%)] light:opacity-60" />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
