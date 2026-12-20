"use client";

import { useState, type FormEvent } from "react";
import { Check, Database, HardDrive, LogIn, RotateCcw, User, X } from "lucide-react";
import { DEFAULT_SETTINGS, useAuth, useLibrary, useSettings, useUi } from "@/components/AppProviders";
import { cn, initials } from "@/lib/format";
import type { SettingsKey } from "@/lib/types";

const SUBTITLE_LANGUAGES = ["English", "Spanish", "French", "German", "Albanian", "Arabic"];

export function SettingsView() {
  const { settings, hydrated, toggleSetting, setSetting } = useSettings();
  const { user, signIn, signOut } = useAuth();
  const { clearLibrary } = useLibrary();
  const { toast } = useUi();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const handleSignIn = (e: FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError("Please enter a valid email address (for example you@example.com).");
      return;
    }
    setFormError(null);
    signIn(name, trimmedEmail);
    setName("");
    setEmail("");
  };

  const resetSettings = () => {
    setSetting("trailers", DEFAULT_SETTINGS.trailers);
    setSetting("imageLogos", DEFAULT_SETTINGS.imageLogos);
    setSetting("spoilerFree", DEFAULT_SETTINGS.spoilerFree);
    setSetting("reduceMotion", DEFAULT_SETTINGS.reduceMotion);
    setSetting("autoplayNext", DEFAULT_SETTINGS.autoplayNext);
    setSetting("subtitles", DEFAULT_SETTINGS.subtitles);
    setSetting("subtitleLanguage", DEFAULT_SETTINGS.subtitleLanguage);
    setSetting("ads", DEFAULT_SETTINGS.ads);
    toast("Settings restored to their defaults.", "success");
  };

  const clearCaches = async () => {
    try {
      if (typeof window !== "undefined" && "caches" in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      }
      toast("Cached static assets were cleared.", "success");
    } catch {
      toast("Couldn't clear caches in this browser.", "error");
    }
  };

  const toggle = (key: "trailers" | "imageLogos" | "spoilerFree" | "reduceMotion" | "autoplayNext" | "subtitles") =>
    toggleSetting(key);

  /** tiny helper to keep the JSX readable */
  const set = <K extends SettingsKey>(key: K, value: typeof DEFAULT_SETTINGS[K]) => setSetting(key, value);

  return (
    <div className="v3-gutter pb-8 pt-28 md:pt-32" data-testid="settings-page">
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">Preferences</p>
      <h1 className="v3-display mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl md:text-5xl">
        Settings
      </h1>
      <p className="mt-3 max-w-2xl text-sm text-white/55 md:text-base">
        Personalize how BoredFlix looks and plays. Everything is stored locally in your browser — no account or
        server is required.
      </p>

      <div className="mt-8 grid max-w-4xl gap-5">
        {/* ------------------------------ Account ------------------------------ */}
        <section className="v3-glass rounded-3xl p-5 md:p-6" data-testid="account-card">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
              <User className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-white">Account</h2>
              <p className="text-xs text-white/45">Demo profile — stored only on this device.</p>
            </div>
          </div>

          {user ? (
            <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-400 text-sm font-bold text-black">
                  {initials(user.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white" data-testid="account-name">
                    {user.name}
                  </p>
                  <p className="truncate text-xs text-white/50" data-testid="account-email">
                    {user.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="sign-out"
                onClick={signOut}
                className="self-start rounded-full border border-white/12 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-white/75 transition hover:bg-white/10 hover:text-white sm:self-auto"
              >
                Sign out
              </button>
            </div>
          ) : (
            <form onSubmit={handleSignIn} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-white/55">Display name</span>
                <input
                  type="text"
                  name="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex"
                  autoComplete="nickname"
                  data-testid="signin-name"
                  className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.05] px-3.5 text-sm text-white placeholder-white/30 outline-none transition focus:border-amber-300/50 focus:bg-white/[0.08]"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-white/55">Email</span>
                <input
                  type="email"
                  name="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                  data-testid="signin-email"
                  className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.05] px-3.5 text-sm text-white placeholder-white/30 outline-none transition focus:border-amber-300/50 focus:bg-white/[0.08]"
                />
              </label>
              <button
                type="submit"
                data-testid="signin-submit"
                className="flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-black transition hover:bg-white/90"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Sign in
              </button>
              {formError ? (
                <p className="text-xs text-red-300 sm:col-span-3" role="alert" data-testid="signin-error">
                  {formError}
                </p>
              ) : (
                <p className="text-xs text-white/35 sm:col-span-3">
                  This is a local demo sign-in — nothing is sent over the network. Your profile unlocks a name and
                  avatar in the header and library.
                </p>
              )}
            </form>
          )}
        </section>

        {/* ----------------------------- Appearance ---------------------------- */}
        <section className="v3-glass rounded-3xl p-5 md:p-6" data-testid="appearance-card">
          <h2 className="text-base font-semibold text-white">Appearance</h2>
          <p className="mt-0.5 text-xs text-white/45">Control artwork, spoilers and motion across the app.</p>
          <div className="mt-3 divide-y divide-white/[0.06]">
            <ToggleRow
              id="trailers"
              label="Trailers"
              description="Show trailer buttons and trailer rows on detail pages, and trailer shortcuts on the home hero."
              checked={settings.trailers}
              onChange={() => toggle("trailers")}
            />
            <ToggleRow
              id="imageLogos"
              label="Image logos"
              description="Prefer title logo artwork in hero banners and detail headers when it's available. Turn off to always show text titles."
              checked={settings.imageLogos}
              onChange={() => toggle("imageLogos")}
            />
            <ToggleRow
              id="spoilerFree"
              label="Spoiler-free mode"
              description="Hide synopses on the home hero and detail pages until you decide to read them."
              checked={settings.spoilerFree}
              onChange={() => toggle("spoilerFree")}
            />
            <ToggleRow
              id="reduceMotion"
              label="Reduce motion"
              description="Minimize animations, the animated background, hero auto-rotation and scroll effects."
              checked={settings.reduceMotion}
              onChange={() => toggle("reduceMotion")}
            />
          </div>
        </section>

        {/* ------------------------------ Playback ----------------------------- */}
        <section className="v3-glass rounded-3xl p-5 md:p-6" data-testid="playback-card">
          <h2 className="text-base font-semibold text-white">Playback</h2>
          <p className="mt-0.5 text-xs text-white/45">Defaults used by the player on every device you sign in on.</p>
          <div className="mt-3 divide-y divide-white/[0.06]">
            <ToggleRow
              id="autoplayNext"
              label="Autoplay next episode"
              description="When a TV episode ends, automatically continue with the next episode."
              checked={settings.autoplayNext}
              onChange={() => toggle("autoplayNext")}
            />
            <ToggleRow
              id="subtitles"
              label="Subtitles"
              description="Start playback with subtitles enabled. You can also toggle captions from the player controls."
              checked={settings.subtitles}
              onChange={() => toggle("subtitles")}
            />
          </div>
          <div className="mt-4 flex flex-col gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <label htmlFor="subtitle-language" className="block text-sm font-semibold text-white">
                Subtitle language
              </label>
              <p className="mt-0.5 text-xs text-white/50">Preferred language for captions and subtitles.</p>
            </div>
            <select
              id="subtitle-language"
              data-testid="subtitle-language"
              value={settings.subtitleLanguage}
              onChange={(e) => set("subtitleLanguage", e.target.value)}
              className="v3-select self-start rounded-xl border border-white/10 bg-white/[0.05] py-2.5 pl-3.5 pr-9 text-sm font-medium text-white outline-none transition hover:bg-white/[0.08] sm:self-auto"
            >
              {SUBTITLE_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
          <p className="mt-3 text-xs text-white/35">
            Playback position, Continue Watching and default server choice are saved automatically on this device.
          </p>
        </section>

        {/* ------------------------------ Data & storage ----------------------- */}
        <section className="v3-glass rounded-3xl p-5 md:p-6" data-testid="data-card">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.06] text-white/70">
              <Database className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-white">Data &amp; storage</h2>
              <p className="text-xs text-white/45">BoredFlix keeps your library and preferences in this browser only.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={resetSettings}
              data-testid="reset-settings"
              className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-4 py-2.5 text-xs font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset settings to defaults
            </button>
            <button
              type="button"
              onClick={clearCaches}
              data-testid="clear-caches"
              className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-4 py-2.5 text-xs font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
            >
              <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
              Clear cached assets
            </button>
            {confirmClear ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-red-400/30 bg-red-400/10 py-1 pl-4 pr-1 text-xs font-medium text-red-200">
                Clear My List, progress &amp; history?
                <button
                  type="button"
                  data-testid="confirm-clear-data"
                  onClick={() => {
                    clearLibrary();
                    setConfirmClear(false);
                    toast("Library, progress and history cleared.", "success");
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-red-400 px-3 py-1.5 text-xs font-semibold text-black transition hover:bg-red-300"
                >
                  <Check className="h-3 w-3" aria-hidden="true" /> Yes, clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  aria-label="Cancel clearing data"
                  className="rounded-full p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                data-testid="clear-library-data"
                className="inline-flex items-center gap-2 rounded-full border border-red-400/20 bg-red-400/[0.06] px-4 py-2.5 text-xs font-semibold text-red-200/90 transition hover:bg-red-400/15 hover:text-red-100"
              >
                Clear My List, progress &amp; history
              </button>
            )}
          </div>
          <p className="mt-4 text-xs text-white/35">
            {hydrated ? "Preferences loaded from this browser." : "Loading preferences…"} Version 1.0.0.
          </p>
        </section>
      </div>
    </div>
  );
}

function ToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-4">
      <div className="min-w-0">
        <p id={`${id}-label`} className="text-sm font-semibold text-white">
          {label}
        </p>
        <p id={`${id}-desc`} className="mt-0.5 text-xs leading-relaxed text-white/50">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-desc`}
        data-testid={`toggle-${id}`}
        onClick={onChange}
        className={cn(
          "relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200",
          checked ? "border-amber-300/40 bg-amber-400" : "border-white/15 bg-white/10"
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow-sm transition duration-200",
            checked ? "translate-x-[22px]" : "translate-x-[2px]"
          )}
        />
      </button>
    </div>
  );
}
