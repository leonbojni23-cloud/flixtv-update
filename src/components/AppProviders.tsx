"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Check, Info, TriangleAlert, X } from "lucide-react";
import type {
  ContinueEntry,
  MediaType,
  Settings,
  SettingsKey,
  StoredItem,
} from "@/lib/types";
import { slugify } from "@/lib/format";

/* ------------------------------------------------------------------ */
/* Storage keys                                                        */
/* ------------------------------------------------------------------ */

export const STORAGE_KEYS = {
  settings: "bf_settings",
  watchlist: "watchlist",
  continueWatching: "continueWatching",
  watched: "watchedHistory",
  user: "flixtv_user",
  token: "flixtv_token",
  banner: "bf_banner_dismissed",
} as const;

// Migrate existing local demo profiles from the previous storage key names.
const LEGACY_STORAGE_KEYS = {
  user: "boredflix_user",
  token: "boredflix_token",
} as const;

export const DEFAULT_SETTINGS: Settings = {
  trailers: true,
  imageLogos: true,
  spoilerFree: false,
  reduceMotion: false,
  autoplayNext: true,
  subtitles: false,
  subtitleLanguage: "English",
  ads: false,
};

function readJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full / private mode */
  }
}

function migrateStorageKey(currentKey: string, legacyKey: string) {
  if (typeof window === "undefined") return;
  try {
    const current = window.localStorage.getItem(currentKey);
    const legacy = window.localStorage.getItem(legacyKey);
    if (!current && legacy) window.localStorage.setItem(currentKey, legacy);
    if (legacy) window.localStorage.removeItem(legacyKey);
  } catch {
    /* ignore storage migration failures */
  }
}

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface AuthUser {
  name: string;
  email: string;
}

export interface ToastItem {
  id: number;
  message: string;
  kind: "info" | "success" | "error";
}

export function progressKey(type: MediaType, id: number, season?: number, episode?: number): string {
  return type === "movie" ? `lp:pos:movie:${id}` : `lp:pos:tv:${id}:${season ?? 1}:${episode ?? 1}`;
}

export function watchedKey(type: MediaType, id: number, season?: number, episode?: number): string {
  return type === "movie" ? `${type}:${id}` : `${type}:${id}:${season ?? 1}:${episode ?? 1}`;
}

interface SettingsCtx {
  settings: Settings;
  hydrated: boolean;
  setSetting: <K extends SettingsKey>(key: K, value: Settings[K]) => void;
  toggleSetting: (key: "trailers" | "imageLogos" | "spoilerFree" | "reduceMotion" | "autoplayNext" | "subtitles" | "ads") => void;
}

interface LibraryCtx {
  hydrated: boolean;
  watchlist: StoredItem[];
  continueWatching: ContinueEntry[];
  watched: string[];
  toggleWatchlist: (item: StoredItem) => void;
  isInWatchlist: (type: MediaType, id: number) => boolean;
  removeFromWatchlist: (type: MediaType, id: number) => void;
  upsertContinue: (entry: Omit<ContinueEntry, "last_watched"> & { last_watched?: string }) => void;
  removeFromContinue: (type: MediaType, id: number, season?: number, episode?: number) => void;
  getContinue: (type: MediaType, id: number, season?: number, episode?: number) => ContinueEntry | undefined;
  getProgress: (type: MediaType, id: number, season?: number, episode?: number) => number;
  setProgress: (type: MediaType, id: number, seconds: number, season?: number, episode?: number) => void;
  toggleWatched: (key: string) => void;
  isWatched: (key: string) => boolean;
  markWatched: (key: string, value?: boolean) => void;
  clearLibrary: () => void;
  /** Key used by the "continue watching" hero cards */
  lastWatchedEntry?: ContinueEntry;
}

interface AuthCtx {
  user: AuthUser | null;
  hydrated: boolean;
  signIn: (name: string, email: string) => void;
  signOut: () => void;
}

interface UiCtx {
  bannerVisible: boolean;
  dismissBanner: () => void;
  scrolled: boolean;
  setScrolled: (v: boolean) => void;
  toasts: ToastItem[];
  toast: (message: string, kind?: ToastItem["kind"]) => void;
  dismissToast: (id: number) => void;
}

const SettingsContext = createContext<SettingsCtx | null>(null);
const LibraryContext = createContext<LibraryCtx | null>(null);
const AuthContext = createContext<AuthCtx | null>(null);
const UiContext = createContext<UiCtx | null>(null);

export function useSettings(): SettingsCtx {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used inside AppProviders");
  return ctx;
}
export function useLibrary(): LibraryCtx {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error("useLibrary must be used inside AppProviders");
  return ctx;
}
export function useAuth(): AuthCtx {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AppProviders");
  return ctx;
}
export function useUi(): UiCtx {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error("useUi must be used inside AppProviders");
  return ctx;
}

/* ------------------------------------------------------------------ */
/* Provider                                                            */
/* ------------------------------------------------------------------ */

export function AppProviders({ children }: { children: ReactNode }) {
  /* ---------- settings ---------- */
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [settingsHydrated, setSettingsHydrated] = useState(false);

  useEffect(() => {
    setSettings({ ...DEFAULT_SETTINGS, ...readJSON<Partial<Settings>>(STORAGE_KEYS.settings, {}) });
    setSettingsHydrated(true);
  }, []);

  useEffect(() => {
    if (!settingsHydrated) return;
    writeJSON(STORAGE_KEYS.settings, settings);
    document.documentElement.classList.toggle("v3-rm", settings.reduceMotion);
  }, [settings, settingsHydrated]);

  const setSetting = useCallback(<K extends SettingsKey>(key: K, value: Settings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  const toggleSetting = useCallback(
    (key: "trailers" | "imageLogos" | "spoilerFree" | "reduceMotion" | "autoplayNext" | "subtitles" | "ads") => {
      setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
    },
    []
  );

  /* ---------- library ---------- */
  const [watchlist, setWatchlist] = useState<StoredItem[]>([]);
  const [continueWatching, setContinueWatching] = useState<ContinueEntry[]>([]);
  const [watched, setWatched] = useState<string[]>([]);
  const [libraryHydrated, setLibraryHydrated] = useState(false);

  const loadLibrary = useCallback(() => {
    setWatchlist(readJSON<StoredItem[]>(STORAGE_KEYS.watchlist, []));
    setContinueWatching(readJSON<ContinueEntry[]>(STORAGE_KEYS.continueWatching, []));
    setWatched(readJSON<string[]>(STORAGE_KEYS.watched, []));
  }, []);

  useEffect(() => {
    loadLibrary();
    setLibraryHydrated(true);
    const onStorage = (e: StorageEvent) => {
      if (!e.key || Object.values(STORAGE_KEYS).includes(e.key as never)) loadLibrary();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [loadLibrary]);

  useEffect(() => {
    if (!libraryHydrated) return;
    writeJSON(STORAGE_KEYS.watchlist, watchlist);
  }, [watchlist, libraryHydrated]);

  useEffect(() => {
    if (!libraryHydrated) return;
    writeJSON(STORAGE_KEYS.continueWatching, continueWatching);
  }, [continueWatching, libraryHydrated]);

  useEffect(() => {
    if (!libraryHydrated) return;
    writeJSON(STORAGE_KEYS.watched, watched);
  }, [watched, libraryHydrated]);

  /* ---------- toasts ---------- */
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastId = useRef(1);
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (message: string, kind: ToastItem["kind"] = "info") => {
      const id = toastId.current++;
      setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
      const timer = setTimeout(() => dismissToast(id), 2800);
      timers.current.set(id, timer);
    },
    [dismissToast]
  );

  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach((t) => clearTimeout(t));
      map.clear();
    };
  }, []);

  /* ---------- library actions ---------- */
  const isInWatchlist = useCallback(
    (type: MediaType, id: number) => watchlist.some((w) => w.media_type === type && w.id === id),
    [watchlist]
  );

  const toggleWatchlist = useCallback(
    (item: StoredItem) => {
      setWatchlist((prev) => {
        const exists = prev.some((w) => w.media_type === item.media_type && w.id === item.id);
        if (exists) {
          toast(`Removed "${item.title}" from My List`, "info");
          return prev.filter((w) => !(w.media_type === item.media_type && w.id === item.id));
        }
        toast(`Added "${item.title}" to My List`, "success");
        return [{ ...item, addedAt: new Date().toISOString() }, ...prev];
      });
    },
    [toast]
  );

  const removeFromWatchlist = useCallback((type: MediaType, id: number) => {
    setWatchlist((prev) => prev.filter((w) => !(w.media_type === type && w.id === id)));
  }, []);

  const upsertContinue = useCallback(
    (entry: Omit<ContinueEntry, "last_watched"> & { last_watched?: string }) => {
      const full: ContinueEntry = { ...entry, last_watched: entry.last_watched || new Date().toISOString() };
      if (typeof window !== "undefined") {
        try {
          const pk = progressKey(full.media_type, full.id, full.season_number, full.episode_number);
          window.localStorage.setItem(pk, String(Math.floor(full.progress)));
        } catch {
          /* ignore */
        }
      }
      setContinueWatching((prev) => {
        const rest = prev.filter(
          (e) =>
            !(
              e.media_type === full.media_type &&
              e.id === full.id &&
              (e.season_number ?? undefined) === (full.season_number ?? undefined) &&
              (e.episode_number ?? undefined) === (full.episode_number ?? undefined)
            )
        );
        return [full, ...rest].slice(0, 40);
      });
    },
    []
  );

  const removeFromContinue = useCallback((type: MediaType, id: number, season?: number, episode?: number) => {
    setContinueWatching((prev) =>
      prev.filter(
        (e) =>
          !(
            e.media_type === type &&
            e.id === id &&
            (season === undefined || (e.season_number ?? 1) === season) &&
            (episode === undefined || (e.episode_number ?? 1) === episode)
          )
      )
    );
    if (typeof window !== "undefined") {
      try {
        if (type === "tv" && season === undefined && episode === undefined) {
          const prefix = `lp:pos:tv:${id}:`;
          Object.keys(window.localStorage)
            .filter((key) => key.startsWith(prefix))
            .forEach((key) => window.localStorage.removeItem(key));
        } else {
          window.localStorage.removeItem(progressKey(type, id, season, episode));
        }
      } catch {
        /* ignore */
      }
    }
  }, []);

  const getContinue = useCallback(
    (type: MediaType, id: number, season?: number, episode?: number) =>
      continueWatching.find(
        (e) =>
          e.media_type === type &&
          e.id === id &&
          (type === "movie" || ((e.season_number ?? 1) === (season ?? 1) && (e.episode_number ?? 1) === (episode ?? 1)))
      ),
    [continueWatching]
  );

  const getProgress = useCallback(
    (type: MediaType, id: number, season?: number, episode?: number) => {
      if (typeof window === "undefined") return 0;
      try {
        const v = parseFloat(window.localStorage.getItem(progressKey(type, id, season, episode)) || "0");
        return Number.isFinite(v) && v > 0 ? v : 0;
      } catch {
        return 0;
      }
    },
    []
  );

  const setProgress = useCallback((type: MediaType, id: number, seconds: number, season?: number, episode?: number) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(progressKey(type, id, season, episode), String(Math.max(0, Math.floor(seconds))));
    } catch {
      /* ignore */
    }
  }, []);

  const isWatched = useCallback((key: string) => watched.includes(key), [watched]);

  const toggleWatched = useCallback((key: string) => {
    setWatched((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }, []);

  const markWatched = useCallback((key: string, value = true) => {
    setWatched((prev) => {
      if (value) return prev.includes(key) ? prev : [...prev, key];
      return prev.filter((k) => k !== key);
    });
  }, []);

  const clearLibrary = useCallback(() => {
    setWatchlist([]);
    setContinueWatching([]);
    setWatched([]);
    if (typeof window !== "undefined") {
      try {
        Object.keys(window.localStorage)
          .filter((k) => k.startsWith("lp:pos:"))
          .forEach((k) => window.localStorage.removeItem(k));
      } catch {
        /* ignore */
      }
    }
  }, []);

  const lastWatchedEntry = useMemo(() => {
    if (!continueWatching.length) return undefined;
    return [...continueWatching].sort((a, b) => (b.last_watched || "").localeCompare(a.last_watched || ""))[0];
  }, [continueWatching]);

  /* ---------- auth (local demo account) ---------- */
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authHydrated, setAuthHydrated] = useState(false);

  useEffect(() => {
    migrateStorageKey(STORAGE_KEYS.user, LEGACY_STORAGE_KEYS.user);
    migrateStorageKey(STORAGE_KEYS.token, LEGACY_STORAGE_KEYS.token);
    setUser(readJSON<AuthUser | null>(STORAGE_KEYS.user, null));
    setAuthHydrated(true);
  }, []);

  const signIn = useCallback(
    (name: string, email: string) => {
      const u: AuthUser = { name: name.trim() || email.split("@")[0] || "Guest", email: email.trim() };
      setUser(u);
      writeJSON(STORAGE_KEYS.user, u);
      try {
        window.localStorage.setItem(STORAGE_KEYS.token, `demo.${btoa(unescape(encodeURIComponent(email)))}`);
      } catch {
        /* ignore */
      }
      toast(`Welcome, ${u.name}! Your library now syncs on this device.`, "success");
    },
    [toast]
  );

  const signOut = useCallback(() => {
    setUser(null);
    try {
      window.localStorage.removeItem(STORAGE_KEYS.user);
      window.localStorage.removeItem(STORAGE_KEYS.token);
    } catch {
      /* ignore */
    }
    toast("Signed out", "info");
  }, [toast]);

  /* ---------- ui ---------- */
  const [bannerVisible, setBannerVisible] = useState(true);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(STORAGE_KEYS.banner) === "1") setBannerVisible(false);
    } catch {
      /* ignore */
    }
  }, []);

  const dismissBanner = useCallback(() => {
    setBannerVisible(false);
    try {
      window.localStorage.setItem(STORAGE_KEYS.banner, "1");
    } catch {
      /* ignore */
    }
  }, []);

  // keep the "last watched" per-title marker available for quick resume links
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (lastWatchedEntry) {
      try {
        window.localStorage.setItem("bf_last_watched", `${lastWatchedEntry.media_type}:${lastWatchedEntry.id}:${slugify(lastWatchedEntry.title)}`);
      } catch {
        /* ignore */
      }
    }
  }, [lastWatchedEntry]);

  const settingsValue = useMemo<SettingsCtx>(
    () => ({ settings, hydrated: settingsHydrated, setSetting, toggleSetting }),
    [settings, settingsHydrated, setSetting, toggleSetting]
  );

  const libraryValue = useMemo<LibraryCtx>(
    () => ({
      hydrated: libraryHydrated,
      watchlist,
      continueWatching,
      watched,
      toggleWatchlist,
      isInWatchlist,
      removeFromWatchlist,
      upsertContinue,
      removeFromContinue,
      getContinue,
      getProgress,
      setProgress,
      toggleWatched,
      isWatched,
      markWatched,
      clearLibrary,
      lastWatchedEntry,
    }),
    [
      libraryHydrated,
      watchlist,
      continueWatching,
      watched,
      toggleWatchlist,
      isInWatchlist,
      removeFromWatchlist,
      upsertContinue,
      removeFromContinue,
      getContinue,
      getProgress,
      setProgress,
      toggleWatched,
      isWatched,
      markWatched,
      clearLibrary,
      lastWatchedEntry,
    ]
  );

  const authValue = useMemo<AuthCtx>(
    () => ({ user, hydrated: authHydrated, signIn, signOut }),
    [user, authHydrated, signIn, signOut]
  );

  const uiValue = useMemo<UiCtx>(
    () => ({ bannerVisible, dismissBanner, scrolled, setScrolled, toasts, toast, dismissToast }),
    [bannerVisible, dismissBanner, scrolled, toasts, toast, dismissToast]
  );

  return (
    <SettingsContext.Provider value={settingsValue}>
      <LibraryContext.Provider value={libraryValue}>
        <AuthContext.Provider value={authValue}>
          <UiContext.Provider value={uiValue}>
            {children}
            {/* Toast viewport */}
            <div className="pointer-events-none fixed right-4 top-4 z-[300] flex w-[min(92vw,360px)] flex-col gap-2" aria-live="polite" aria-atomic="false">
              {toasts.map((t) => (
                <div
                  key={t.id}
                  className="v3-pop pointer-events-auto flex items-start gap-2.5 rounded-2xl border border-white/10 bg-[#0d1017]/95 px-3.5 py-3 text-sm text-white shadow-[0_16px_50px_rgba(0,0,0,0.55)] backdrop-blur-xl"
                  role="status"
                >
                  {t.kind === "success" ? (
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : t.kind === "error" ? (
                    <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  ) : (
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  )}
                  <span className="min-w-0 flex-1 leading-snug">{t.message}</span>
                  <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={() => dismissToast(t.id)}
                    className="rounded-md p-0.5 text-white/50 transition hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </UiContext.Provider>
        </AuthContext.Provider>
      </LibraryContext.Provider>
    </SettingsContext.Provider>
  );
}
