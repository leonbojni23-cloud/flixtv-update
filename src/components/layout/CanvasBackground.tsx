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

interface PaletteColor {
  r: number;
  g: number;
  b: number;
}

interface HeroPaletteEvent {
  r?: number;
  g?: number;
  b?: number;
  colors?: PaletteColor[];
}

const DEFAULT_COLOR: PaletteColor = { r: 108, g: 112, b: 130 };
const STAR_COUNT = 108;
const FRAME_INTERVAL = 1000 / 30;

/**
 * Full-app ambient background. Artwork colors are painted as low-opacity
 * radial washes, so the effect stays GPU-light and does not cover page content.
 */
export function CanvasBackground() {
  const ref = useRef<HTMLCanvasElement>(null);
  const paletteRef = useRef<PaletteColor[]>([
    { ...DEFAULT_COLOR },
    { ...DEFAULT_COLOR },
    { ...DEFAULT_COLOR },
  ]);
  const targetPaletteRef = useRef<PaletteColor[]>([
    { ...DEFAULT_COLOR },
    { ...DEFAULT_COLOR },
    { ...DEFAULT_COLOR },
  ]);
  const { settings } = useSettings();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let lastDrawAt = 0;
    const reduceMotion =
      settings.reduceMotion ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // A restrained backing resolution avoids wasting pixels on a decorative layer,
    // especially on high-DPI phones and TV hardware.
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

    const drawGlow = (
      color: PaletteColor,
      x: number,
      y: number,
      radius: number,
      opacity: number
    ) => {
      const centerX = width * x;
      const centerY = height * y;
      const gradient = ctx.createRadialGradient(
        centerX, centerY, 0,
        centerX, centerY, radius
      );
      gradient.addColorStop(0, \`rgba(\${color.r},\${color.g},\${color.b},\${opacity})\`);
      gradient.addColorStop(0.42, \`rgba(\${color.r},\${color.g},\${color.b},\${opacity * 0.34})\`);
      gradient.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    };

    const draw = (time: number, immediate = false) => {
      const elapsed = lastDrawAt
        ? Math.max(1, Math.min(time - lastDrawAt, 120))
        : FRAME_INTERVAL;
      lastDrawAt = time;

      // Smoothly blend to the active artwork palette instead of snapping colors.
      const blend = immediate || reduceMotion
        ? 1
        : 1 - Math.exp(-elapsed / 620);
      paletteRef.current = paletteRef.current.map((color, index) => {
        const target = targetPaletteRef.current[index];
        return {
          r: Math.round(color.r + (target.r - color.r) * blend),
          g: Math.round(color.g + (target.g - color.g) * blend),
          b: Math.round(color.b + (target.b - color.b) * blend),
        };
      });

      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#05060b";
      ctx.fillRect(0, 0, width, height);

      // Only the active hero artwork supplies these hues. Their low opacity
      // keeps the app dark and cinematic while tinting the entire fixed backdrop.
      const [primary, secondary, tertiary] = paletteRef.current;
      const spread = Math.max(width, height);
      ctx.globalCompositeOperation = "screen";
      drawGlow(primary, 0.77, 0.22, spread * 0.76, 0.078);
      drawGlow(secondary, 0.13, 0.62, spread * 0.58, 0.034);
      drawGlow(tertiary, 0.63, 0.91, spread * 0.55, 0.025);

      ctx.globalCompositeOperation = "source-over";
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
      ctx.globalCompositeOperation = "source-over";
    };

    const onHeroPalette = (event: Event) => {
      const detail = (event as CustomEvent<HeroPaletteEvent>).detail;
      if (!detail) return;

      const rawColors = Array.isArray(detail.colors) && detail.colors.length
        ? detail.colors.slice(0, 3)
        : typeof detail.r === "number" &&
            typeof detail.g === "number" &&
            typeof detail.b === "number"
          ? [{ r: detail.r, g: detail.g, b: detail.b }]
          : [];

      const validColors = rawColors.filter((color) =>
        color &&
        Number.isFinite(color.r) &&
        Number.isFinite(color.g) &&
        Number.isFinite(color.b)
      );
      if (!validColors.length) return;

      const clampColor = (color: PaletteColor): PaletteColor => ({
        r: Math.max(0, Math.min(255, Math.round(color.r))),
        g: Math.max(0, Math.min(255, Math.round(color.g))),
        b: Math.max(0, Math.min(255, Math.round(color.b))),
      });
      const colors = validColors.map(clampColor);
      const primary = colors[0];
      targetPaletteRef.current = [
        primary,
        colors[1] || primary,
        colors[2] || colors[1] || primary,
      ];

      if (reduceMotion) {
        paletteRef.current = targetPaletteRef.current.map((color) => ({ ...color }));
        draw(performance.now(), true);
      }
    };

    window.addEventListener("flxtv:hero-palette", onHeroPalette);
    resize();
    draw(performance.now(), true);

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
      window.removeEventListener("flxtv:hero-palette", onHeroPalette);
      observer.disconnect();
    };
  }, [settings.reduceMotion]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#05060b]">
      <canvas ref={ref} className="relative h-full w-full" />
    </div>
  );
}
