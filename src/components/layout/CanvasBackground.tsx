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

const STAR_COUNT = 108;
const FRAME_INTERVAL = 1000 / 30;

/**
 * Low-cost global ambient layer. The active Hero artwork supplies its color
 * directly through CSS variables; the blurred image works even without CORS.
 */
export function CanvasBackground() {
  const ref = useRef<HTMLCanvasElement>(null);
  const { settings } = useSettings();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let width = 0;
    let height = 0;
    const reduceMotion =
      settings.reduceMotion ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
    const stars: Star[] = Array.from({ length: STAR_COUNT }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 1.1 + 0.2,
      a: Math.random() * 0.42 + 0.1,
      tw: Math.random() * Math.PI * 2,
      sp: 0.12 + Math.random() * 0.55,
    }));

    const resize = () => {
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (time: number) => {
      // Keep this canvas transparent. The CSS artwork and color washes must
      // remain visible below it; this layer is only for the subtle star field.
      ctx.clearRect(0, 0, width, height);
      for (const star of stars) {
        const twinkle = 0.58 + 0.42 * Math.sin(time * 0.0012 * star.sp + star.tw);
        const y = ((star.y + time * 0.0000045 * star.sp) % 1) * height;
        ctx.globalAlpha = star.a * twinkle;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(star.x * width, y, star.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    resize();
    draw(performance.now());

    let animationFrame = 0;
    if (!reduceMotion) {
      let previousFrame = 0;
      const loop = (time: number) => {
        if (!previousFrame || time - previousFrame >= FRAME_INTERVAL) {
          previousFrame = time;
          draw(time);
        }
        animationFrame = window.requestAnimationFrame(loop);
      };
      animationFrame = window.requestAnimationFrame(loop);
    }

    const observer = new ResizeObserver(() => {
      resize();
      draw(performance.now());
    });
    observer.observe(canvas);

    return () => {
      window.cancelAnimationFrame(animationFrame);
      observer.disconnect();
    };
  }, [settings.reduceMotion]);

  return (
    <div aria-hidden="true" className="flxtv-ambient fixed inset-0 z-0 overflow-hidden bg-[#05060b]">
      <div className="flxtv-ambient-artwork absolute" />
      <div className="flxtv-ambient-palette absolute inset-0" />
      <canvas ref={ref} className="relative z-10 h-full w-full" />
    </div>
  );
}
