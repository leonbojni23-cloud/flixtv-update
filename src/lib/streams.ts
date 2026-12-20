import type { MediaType } from "./types";

/**
 * Demo stream provider.
 *
 * The reference site pointed its player at third-party embed iframes. This
 * clone intentionally ships only legal demo streams (public test videos from
 * Mux test-streams, W3C media and Unified Streaming demos). Replace the URLs
 * below with your own licensed sources — the player, source picker, 4K toggle
 * and watch party keep working unchanged.
 */

export interface StreamSource {
  id: string;
  name: string;
  url: string;
  kind: "hls" | "mp4";
  quality: string;
  note: string;
  ultra4k?: boolean;
}

interface DemoStream {
  url: string;
  kind: "hls" | "mp4";
  quality: string;
  note: string;
}

/** Deterministic server list (same on every title so "Server 1" is always HLS, etc.). */
const BASE_STREAMS: DemoStream[] = [
  {
    url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
    kind: "hls",
    quality: "1080p",
    note: "HLS adaptive stream · Big Buck Bunny (Mux test stream)",
  },
  {
    url: "https://media.w3.org/2010/05/bunny/trailer.mp4",
    kind: "mp4",
    quality: "HD",
    note: "MP4 · Big Buck Bunny trailer (Blender Foundation)",
  },
  {
    url: "https://test-streams.mux.dev/pts_shift/master.m3u8",
    kind: "hls",
    quality: "Auto",
    note: "HLS multi-variant test stream (Mux)",
  },
  {
    url: "https://media.w3.org/2010/05/sintel/trailer.mp4",
    kind: "mp4",
    quality: "HD",
    note: "MP4 · Sintel trailer (Blender Foundation)",
  },
  {
    url: "https://test-streams.mux.dev/tos_ismc/main.m3u8",
    kind: "hls",
    quality: "1080p",
    note: "HLS adaptive stream · Tears of Steel (Mux test stream)",
  },
];

const ULTRA_4K: DemoStream = {
  url: "https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8",
  kind: "hls",
  quality: "4K UHD",
  note: "4K UHD demo stream · Tears of Steel (Unified Streaming)",
};

export function getSources(opts: {
  mediaType: MediaType;
  id: number;
  season?: number;
  episode?: number;
  ultra4k?: boolean;
}): StreamSource[] {
  const base: StreamSource[] = BASE_STREAMS.map((s, i) => ({
    id: `server-${i + 1}`,
    name: `Server ${i + 1}`,
    url: s.url,
    kind: s.kind,
    quality: s.quality,
    note: s.note,
  }));
  if (opts.ultra4k) {
    return [
      {
        id: "ultra-4k",
        name: "Server 1 · 4K",
        url: ULTRA_4K.url,
        kind: ULTRA_4K.kind,
        quality: ULTRA_4K.quality,
        note: ULTRA_4K.note,
        ultra4k: true,
      },
      ...base,
    ];
  }
  return base;
}

export const DEMO_STREAM_NOTE =
  "Demo streams use public test videos (Mux test streams / Blender open movies via W3C). Replace them in src/lib/streams.ts with your own licensed sources.";
