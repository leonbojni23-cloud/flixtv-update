"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Link2,
  LogIn,
  PartyPopper,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { useUi } from "@/components/AppProviders";
import { Faq, type FaqEntry } from "@/components/ui/Faq";
import { cn, formatDate } from "@/lib/format";
import {
  formatPartyCode,
  makePartyCode,
  normalizePartyCode,
  readParties,
  writeParties,
  type PartyRecord,
} from "@/lib/parties";
import type { MediaType } from "@/lib/types";

export interface PartySuggestion {
  id: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
}

const FAQ_ENTRIES: FaqEntry[] = [
  {
    question: "How do BoredFlix watch parties work?",
    answer:
      "Create a room, pick what you want to watch and share the 6-character code with your friends. Everyone opens the room and the demo stream plays in sync while you chat in the sidebar.",
  },
  {
    question: "Do watch parties need an account?",
    answer:
      "No. Rooms, chat and playback sync are completely anonymous and work without signing up. Everything is stored locally in your browser.",
  },
  {
    question: "How does sync work in this demo?",
    answer:
      "Sync and chat use the browser's BroadcastChannel API, so they work instantly between tabs and windows on this device. A production deployment would relay the same messages through a realtime server.",
  },
  {
    question: "Which video does a party play?",
    answer:
      "The room uses the same legal public demo streams as the rest of this clone (Mux test streams and W3C / Blender open-movie samples). No copyrighted titles are streamed.",
  },
];

const HOW_IT_WORKS = [
  {
    icon: PartyPopper,
    title: "Create a room",
    text: "Give your party a name and choose a movie or show from the catalog.",
  },
  {
    icon: ShareIcon,
    title: "Share the code",
    text: "Send the 6-character code or invite link to the people you want to watch with.",
  },
  {
    icon: Play,
    title: "Press play together",
    text: "The host controls playback while everyone follows along and chats in real time.",
  },
];

function ShareIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98" />
    </svg>
  );
}

export function PartiesView({ suggestions }: { suggestions: PartySuggestion[] }) {
  const router = useRouter();
  const { toast } = useUi();

  const [parties, setParties] = useState<PartyRecord[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [hostName, setHostName] = useState("");
  const [titleInput, setTitleInput] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);

  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);

  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    setParties(readParties());
    setHydrated(true);
  }, []);

  const persist = (list: PartyRecord[]) => {
    setParties(list);
    writeParties(list);
  };

  const matchSuggestion = (title: string): PartySuggestion | undefined => {
    const t = title.trim().toLowerCase();
    if (!t) return undefined;
    return suggestions.find((s) => s.title.toLowerCase() === t);
  };

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    const title = titleInput.trim();
    if (!title) {
      setCreateError("Tell everyone what you're watching first (any movie or show title works).");
      return;
    }
    if (title.length > 80) {
      setCreateError("Keep the title under 80 characters.");
      return;
    }
    setCreateError(null);
    const code = makePartyCode(parties.map((p) => p.code));
    const hit = matchSuggestion(title);
    const record: PartyRecord = {
      code,
      title,
      host: hostName.trim() || "Host",
      media_type: hit?.media_type ?? null,
      id: hit?.id ?? null,
      poster_path: hit?.poster_path ?? null,
      createdAt: new Date().toISOString(),
    };
    persist([record, ...parties]);
    toast(`Watch party ${formatPartyCode(code)} is ready!`, "success");
    router.push(`/party/${code}`);
  };

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    const code = normalizePartyCode(joinCode);
    if (code.length !== 6) {
      setJoinError("Enter the 6-character party code (letters and numbers).");
      return;
    }
    setJoinError(null);
    if (!parties.some((p) => p.code.toUpperCase() === code)) {
      const record: PartyRecord = {
        code,
        title: "Watch Party",
        host: "Guest",
        createdAt: new Date().toISOString(),
      };
      persist([record, ...parties]);
    }
    router.push(`/party/${code}`);
  };

  const removeParty = (code: string) => {
    persist(parties.filter((p) => p.code !== code));
    toast("Party removed from this device.", "info");
  };

  const copyInvite = async (code: string) => {
    const link = `${window.location.origin}/party/${code}`;
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = link;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        /* ignore */
      }
    }
    setCopiedCode(code);
    toast("Invite link copied to clipboard.", "success");
    window.setTimeout(() => setCopiedCode((c) => (c === code ? null : c)), 2200);
  };

  const sorted = useMemo(
    () => parties.slice().sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")),
    [parties]
  );

  return (
    <div className="v3-gutter pb-8 pt-28 md:pt-32" data-testid="parties-page">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[32px] border border-white/[0.08] bg-[radial-gradient(110%_120%_at_0%_0%,rgba(251,191,36,0.2),transparent_55%),radial-gradient(100%_100%_at_100%_100%,rgba(168,85,247,0.18),transparent_55%)] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.45)] sm:p-9 md:p-12">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-fuchsia-500/20 blur-3xl" aria-hidden="true" />
        <div className="relative max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-fuchsia-300/25 bg-fuchsia-300/10 px-3.5 py-1.5 text-xs font-semibold text-fuchsia-200">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            Watch together
          </span>
          <h1 className="v3-display mt-5 text-3xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl md:text-6xl">
            Movie night,{" "}
            <span className="bg-linear-to-r from-amber-200 via-amber-300 to-fuchsia-300 bg-clip-text text-transparent">
              minus the group chat chaos.
            </span>
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-relaxed text-white/65 md:text-base">
            Start a BoredFlix watch party, send one code to your friends and press play at the same time.
            Playback stays in sync and the chat lives right next to the video.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-white/70">
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" /> Free, no account needed
            </span>
            <span className="flex items-center gap-2">
              <Users className="h-4 w-4 text-fuchsia-300" aria-hidden="true" /> Up to 12 friends
            </span>
            <span className="flex items-center gap-2">
              <Play className="h-4 w-4 text-emerald-300" aria-hidden="true" /> Synced demo player
            </span>
          </div>
        </div>
      </section>

      {/* Create / Join */}
      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <section className="v3-glass rounded-3xl p-5 md:p-7" aria-labelledby="create-party-heading">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300">
              <Plus className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="create-party-heading" className="text-lg font-semibold text-white">
                Start a watch party
              </h2>
              <p className="text-xs text-white/45">You&apos;ll be the host and control playback.</p>
            </div>
          </div>

          <form onSubmit={handleCreate} noValidate className="mt-5 grid gap-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-white/55">What are you watching?</span>
              <input
                type="text"
                name="title"
                list="party-title-suggestions"
                value={titleInput}
                onChange={(e) => {
                  setTitleInput(e.target.value);
                  if (createError) setCreateError(null);
                }}
                placeholder="e.g. Avengers: Doomsday or Tulsa King"
                autoComplete="off"
                maxLength={80}
                aria-invalid={Boolean(createError)}
                data-testid="party-title-input"
                className={cn(
                  "h-12 w-full rounded-xl border bg-white/[0.05] px-4 text-sm text-white placeholder-white/30 outline-none transition focus:bg-white/[0.08]",
                  createError ? "border-red-400/60" : "border-white/10 focus:border-amber-300/50"
                )}
              />
              <datalist id="party-title-suggestions">
                {suggestions.map((s) => (
                  <option key={`${s.media_type}-${s.id}`} value={s.title} />
                ))}
              </datalist>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-white/55">Your name (optional)</span>
              <input
                type="text"
                name="host"
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                placeholder="Host"
                autoComplete="nickname"
                maxLength={24}
                data-testid="party-name-input"
                className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.05] px-4 text-sm text-white placeholder-white/30 outline-none transition focus:border-amber-300/50 focus:bg-white/[0.08]"
              />
            </label>
            {createError ? (
              <p role="alert" data-testid="create-party-error" className="text-xs text-red-300">
                {createError}
              </p>
            ) : null}
            <button
              type="submit"
              data-testid="create-party"
              className="mt-1 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-amber-400 px-6 text-sm font-semibold text-black shadow-[0_10px_30px_rgba(251,191,36,0.25)] transition hover:bg-amber-300 active:scale-[0.99] sm:w-auto sm:self-start"
            >
              <PartyPopper className="h-4 w-4" aria-hidden="true" />
              Create watch party
            </button>
          </form>
        </section>

        <div className="flex flex-col gap-5">
          <section className="v3-glass rounded-3xl p-5 md:p-7" aria-labelledby="join-party-heading">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-fuchsia-400/15 text-fuchsia-300">
                <LogIn className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 id="join-party-heading" className="text-lg font-semibold text-white">
                  Join with a code
                </h2>
                <p className="text-xs text-white/45">Got an invite? Enter the 6-character room code.</p>
              </div>
            </div>
            <form onSubmit={handleJoin} noValidate className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <label className="flex-1">
                <span className="sr-only">Party code</span>
                <input
                  type="text"
                  name="code"
                  value={joinCode}
                  onChange={(e) => {
                    setJoinCode(normalizePartyCode(e.target.value));
                    if (joinError) setJoinError(null);
                  }}
                  placeholder="ABC123"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={6}
                  aria-invalid={Boolean(joinError)}
                  data-testid="join-code-input"
                  className={cn(
                    "h-12 w-full rounded-xl border bg-white/[0.05] px-4 text-center font-mono text-lg font-semibold uppercase tracking-[0.3em] text-white placeholder-white/25 outline-none transition focus:bg-white/[0.08] sm:text-left",
                    joinError ? "border-red-400/60" : "border-white/10 focus:border-fuchsia-300/50"
                  )}
                />
              </label>
              <button
                type="submit"
                data-testid="join-party"
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-6 text-sm font-semibold text-white transition hover:bg-white/15 active:scale-[0.99]"
              >
                Join party
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
            {joinError ? (
              <p role="alert" data-testid="join-party-error" className="mt-2 text-xs text-red-300">
                {joinError}
              </p>
            ) : (
              <p className="mt-2 text-xs text-white/35">
                Demo rooms run in your browser — invitees enter the same code on this device to join.
              </p>
            )}
          </section>

          <section className="v3-glass flex-1 rounded-3xl p-5 md:p-7" aria-labelledby="your-parties-heading">
            <div className="flex items-center justify-between gap-3">
              <h2 id="your-parties-heading" className="text-lg font-semibold text-white">
                Your parties
              </h2>
              <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-white/60">
                {hydrated ? sorted.length : "…"}
              </span>
            </div>
            {sorted.length ? (
              <ul className="mt-4 space-y-2.5" data-testid="party-list">
                {sorted.map((p) => (
                  <li
                    key={p.code}
                    data-testid={`party-item-${p.code}`}
                    className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3 transition hover:border-white/[0.14] hover:bg-white/[0.05]"
                  >
                    <span className="flex h-11 min-w-[74px] items-center justify-center rounded-xl border border-amber-300/25 bg-amber-300/10 px-2 font-mono text-sm font-bold tracking-widest text-amber-200">
                      {formatPartyCode(p.code)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">{p.title}</p>
                      <p className="truncate text-[11px] text-white/45">
                        Hosted by {p.host || "Host"} · {p.createdAt ? formatDate(p.createdAt.slice(0, 10)) : "Today"}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyInvite(p.code)}
                        aria-label={`Copy invite link for ${p.title}`}
                        data-testid={`copy-invite-${p.code}`}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-white/70 transition hover:bg-white/10 hover:text-white"
                      >
                        {copiedCode === p.code ? (
                          <Check className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                        ) : (
                          <Link2 className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeParty(p.code)}
                        aria-label={`Remove ${p.title} party`}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-white/55 transition hover:border-red-400/30 hover:bg-red-400/10 hover:text-red-300"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <Link
                        href={`/party/${p.code}`}
                        data-testid={`open-party-${p.code}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-black transition hover:bg-white/90"
                      >
                        Open room
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-6 text-center text-sm text-white/45">
                {hydrated
                  ? "No parties yet. Create one above or join with a code — your rooms will show up here."
                  : "Loading your rooms…"}
              </p>
            )}
          </section>
        </div>
      </div>

      {/* How it works */}
      <section className="mt-12" aria-labelledby="how-parties-work">
        <h2
          id="how-parties-work"
          className="mb-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-widest text-zinc-500"
        >
          <span>How it works</span>
          <span className="h-px flex-1 bg-white/[0.06]" />
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {HOW_IT_WORKS.map((step, i) => {
            const Icon = step.icon;
            return (
              <div key={step.title} className="v3-glass v3-card-in rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-fuchsia-400/15 text-fuchsia-300">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="v3-display text-3xl font-extrabold text-white/10">0{i + 1}</span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-white">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-white/55">{step.text}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQ */}
      <div className="mt-10" data-testid="parties-faq">
        <Faq entries={FAQ_ENTRIES} heading="Watch party FAQ" />
      </div>

      <p className="mt-4 flex items-start gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.025] px-4 py-3 text-xs leading-relaxed text-white/40">
        <Copy className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Demo notice: watch parties use local browser storage and BroadcastChannel, so sync and chat work between
        tabs or windows on this device. No data leaves your browser.
      </p>
    </div>
  );
}
