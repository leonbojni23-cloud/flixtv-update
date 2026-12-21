"use client";

import { useEffect, useRef, useState } from "react";
import { useSettings } from "@/components/AppProviders";

interface Star {
  x: number;
  y: number;
  r: number;
  a: number;
  tw: number;
  sp: number;
}

const STAR_COUNT = 48;
const FRAME_INTERVAL = 1000 / 20;

/**
 * Low-cost global ambient layer. The active Hero artwork supplies its color
 * directly through CSS variables; the blurred image works even without CORS.
 */
export function CanvasBackground() {
  const ref = useRef<HTMLCanvasElement>(null);
  const activeArtworkRef = useRef(0);
  const [artworkLayers, setArtworkLayers] = useState<[string, string]>(["", ""]);
  const [activeArtwork, setActiveArtwork] = useState(0);
  const { settings } = useSettings();

  useEffect(() => {
    const onArtwork = (event: Event) => {
      const src = (event as CustomEvent<{ src?: string }>).detail?.src;
      if (!src) return;

      const nextLayer = activeArtworkRef.current === 0 ? 1 : 0;
      const preload = new window.Image();
      preload.onload = () => {
        setArtworkLayers((current) => {
          const next: [string, string] = [...current];
          next[nextLayer] = src;
          return next;
        });
        activeArtworkRef.current = nextLayer;
        setActiveArtwork(nextLayer);
      };
      preload.onerror = () => {
        // Keep the currently visible artwork if the new image fails.
      };
      preload.src = src;
    };

    window.addEventListener("flxtv:hero-artwork", onArtwork);
    return () => window.removeEventListener("flxtv:hero-artwork", onArtwork);
  }, []);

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
    const dpr = Math.min(window.devicePixelRatio || 1, 1.2);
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
    let previousFrame = 0;
    const loop = (time: number) => {
      if (!previousFrame || time - previousFrame >= FRAME_INTERVAL) {
        previousFrame = time;
        draw(time);
      }
      animationFrame = window.requestAnimationFrame(loop);
    };
    const startAnimation = () => {
      if (!reduceMotion && !document.hidden && !animationFrame) {
        previousFrame = 0;
        animationFrame = window.requestAnimationFrame(loop);
      }
    };
    const stopAnimation = () => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    };
    const onVisibilityChange = () => {
      if (document.hidden) stopAnimation();
      else {
        draw(performance.now());
        startAnimation();
      }
    };
    if (!reduceMotion) {
      startAnimation();
      document.addEventListener("visibilitychange", onVisibilityChange);
    }

    const observer = new ResizeObserver(() => {
      resize();
      draw(performance.now());
    });
    observer.observe(canvas);

    return () => {
      stopAnimation();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      observer.disconnect();
    };
  }, [settings.reduceMotion]);

  return (
    <div aria-hidden="true" className="flxtv-ambient fixed inset-0 z-0 overflow-hidden bg-[#05060b]">
      {artworkLayers.map((src, index) => (
        <div
          key={index}
          aria-hidden="true"
          className={"flxtv-ambient-artwork absolute " + (src && activeArtwork === index ? "is-active" : "")}
          style={src ? { backgroundImage: `url("${src}")` } : undefined}
        />
      ))}
      <div className="flxtv-ambient-palette absolute inset-0" />
      <canvas ref={ref} className="relative z-10 h-full w-full" />
    </div>
  );
}
