"use client";

import { useEffect, useRef } from "react";
import { useSettings } from "@/components/AppProviders";

interface Star {
  x: number;
  y: number;
  r: number;
  a: number;
  tw: number;
  sp: number;
}

const ORBS = [
  { x: 0.12, y: 0.18, r: 0.5, c: [252, 211, 77], a: 0.04, px: 0.0, py: 0.3 },
  { x: 0.88, y: 0.22, r: 0.55, c: [59, 130, 246], a: 0.04, px: 1.2, py: 0.0 },
  { x: 0.5, y: 0.95, r: 0.6, c: [168, 85, 247], a: 0.035, px: 2.4, py: 1.4 },
  { x: 0.3, y: 0.7, r: 0.4, c: [251, 146, 60], a: 0.025, px: 0.7, py: 2.1 },
];

/** Animated deep-space canvas that sits behind the whole app (like the reference site). */
export function CanvasBackground() {
  const ref = useRef<HTMLCanvasElement>(null);
  const paletteRef = useRef({ r: 108, g: 112, b: 130 });
  const { settings } = useSettings();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const stars: Star[] = Array.from({ length: 150 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 1.25 + 0.2,
      a: Math.random() * 0.55 + 0.12,
      tw: Math.random() * Math.PI * 2,
      sp: 0.12 + Math.random() * 0.55,
    }));

    const resize = () => {
      w = canvas.clientWidth || window.innerWidth;
      h = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (t: number) => {
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#05060b";
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = "lighter";
      for (const o of ORBS) {
        const cx = (o.x + Math.sin(t * 0.00005 + o.px) * 0.07) * w;
        const cy = (o.y + Math.cos(t * 0.00004 + o.py) * 0.06) * h;
        const rad = o.r * Math.max(w, h);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0, `rgba(${o.c[0]},${o.c[1]},${o.c[2]},${o.a})`);
        g.addColorStop(0.55, `rgba(${o.c[0]},${o.c[1]},${o.c[2]},${o.a * 0.35})`);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }

      const palette = paletteRef.current;
      ctx.globalCompositeOperation = "screen";
      const glowRadius = Math.max(w, h) * 0.78;
      const heroGlow = ctx.createRadialGradient(w * 0.74, h * 0.30, 0, w * 0.74, h * 0.30, glowRadius);
      heroGlow.addColorStop(0, `rgba(${palette.r},${palette.g},${palette.b},0.075)`);
      heroGlow.addColorStop(0.48, `rgba(${palette.r},${palette.g},${palette.b},0.028)`);
      heroGlow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = heroGlow;
      ctx.fillRect(0, 0, w, h);

      for (const s of stars) {
        const twinkle = 0.55 + 0.45 * Math.sin(t * 0.0012 * s.sp + s.tw);
        const y = ((s.y + t * 0.0000045 * s.sp) % 1) * h;
        ctx.globalAlpha = s.a * twinkle;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(s.x * w, y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    };

    const onHeroPalette = (event: Event) => {
      const detail = (event as CustomEvent<{ r?: number; g?: number; b?: number }>).detail;
      if (!detail) return;
      const values = [detail.r, detail.g, detail.b];
      if (values.some((value) => typeof value !== "number" || !Number.isFinite(value))) return;
      paletteRef.current = {
        r: Math.max(0, Math.min(255, Math.round(detail.r!))),
        g: Math.max(0, Math.min(255, Math.round(detail.g!))),
        b: Math.max(0, Math.min(255, Math.round(detail.b!))),
      };
      if (settings.reduceMotion) draw(performance.now());
    };
    window.addEventListener("flxtv:hero-palette", onHeroPalette);

    resize();
    draw(0);

    let raf = 0;
    const reduce =
      settings.reduceMotion ||
      (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (!reduce) {
      const loop = (t: number) => {
        draw(t);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }

    const ro = new ResizeObserver(() => {
      resize();
      draw(performance.now());
    });
    ro.observe(canvas);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("flxtv:hero-palette", onHeroPalette);
      ro.disconnect();
    };
  }, [settings.reduceMotion]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#05060b]">
      <canvas ref={ref} className="relative h-full w-full" />
    </div>
  );
}
