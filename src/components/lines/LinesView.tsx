"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Check, Clipboard, Copy, MonitorPlay, RefreshCw, ShieldCheck, Sparkles, Tv, Wifi } from "lucide-react";
import { useUi } from "@/components/AppProviders";
import { cn } from "@/lib/format";

const PLANS = [
  { value: "trial", label: "1 Month Free Trial", note: "Try every channel free for 30 days." },
  { value: "quarter", label: "3 Months", note: "A full season of entertainment." },
  { value: "year", label: "12 Months", note: "Best value for cord-cutters." },
] as const;

type PlanValue = (typeof PLANS)[number]["value"];

const STEPS = [
  {
    icon: Clipboard,
    title: "Request your demo line",
    text: "Pick a plan and fill in the short form. We generate a demo IPTV line code instantly on this device.",
  },
  {
    icon: MonitorPlay,
    title: "Open your IPTV player",
    text: "Use any IPTV player that accepts an M3U link or Xtream code — like the companion ZapMate player.",
  },
  {
    icon: Tv,
    title: "Start watching",
    text: "Load your demo line and explore live channels, movies and series from a single playlist.",
  },
];

const FAQS = [
  {
    q: "Is the free IPTV line really free?",
    a: "This page is part of an educational demo clone. The line code it generates is a sample code only — no real IPTV service or channel list is provided or sold.",
  },
  {
    q: "Where is my line code stored?",
    a: "Only in this browser's local storage. Nothing is sent to a server and you can clear it any time from Settings → Data & storage.",
  },
  {
    q: "Which players work with the line?",
    a: "Any IPTV player that accepts a standard M3U playlist URL or Xtream Codes login. The demo code follows the usual format so you can see how activation works.",
  },
  {
    q: "Do I need an account on BoredFlix?",
    a: "No. BoredFlix and the demo IPTV page work without an account. Signing in is a local, optional profile stored in your browser.",
  },
];

function randomChunk(len: number): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

interface GeneratedLine {
  code: string;
  plan: PlanValue;
  name: string;
  email: string;
  createdAt: string;
}

export function LinesView() {
  const { toast } = useUi();
  const [plan, setPlan] = useState<PlanValue>("trial");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<GeneratedLine | null>(null);
  const [copied, setCopied] = useState(false);

  const selectedPlan = useMemo(() => PLANS.find((p) => p.value === plan) || PLANS[0], [plan]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address so we can format your demo line.");
      return;
    }
    setError(null);
    const line: GeneratedLine = {
      code: `ZM-DEMO-${randomChunk(4)}-${randomChunk(4)}-${randomChunk(4)}`,
      plan,
      name: name.trim() || "Guest",
      email: trimmedEmail,
      createdAt: new Date().toISOString(),
    };
    setGenerated(line);
    setCopied(false);
    try {
      window.localStorage.setItem("bf_demo_line", JSON.stringify(line));
    } catch {
      /* storage unavailable */
    }
    toast("Your demo IPTV line is ready!", "success");
  };

  const copyCode = async () => {
    if (!generated) return;
    try {
      await navigator.clipboard.writeText(generated.code);
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = generated.code;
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
    setCopied(true);
    toast("Line code copied to clipboard.", "success");
    window.setTimeout(() => setCopied(false), 2400);
  };

  const reset = () => {
    setGenerated(null);
    setCopied(false);
  };

  return (
    <div className="v3-gutter pb-8 pt-28 md:pt-32" data-testid="lines-page">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[32px] border border-white/[0.08] bg-[radial-gradient(120%_120%_at_0%_0%,rgba(251,191,36,0.22),transparent_55%),radial-gradient(100%_100%_at_100%_100%,rgba(59,130,246,0.18),transparent_55%)] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.45)] sm:p-9 md:p-12">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-amber-400/20 blur-3xl" aria-hidden="true" />
        <div className="relative max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/10 px-3.5 py-1.5 text-xs font-semibold text-amber-200">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Free IPTV line · demo
          </span>
          <h1 className="v3-display mt-5 text-3xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl md:text-6xl">
            One free IPTV line.
            <br />
            <span className="bg-linear-to-r from-amber-200 via-amber-300 to-orange-300 bg-clip-text text-transparent">
              Every channel in one place.
            </span>
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-relaxed text-white/65 md:text-base">
            Generate a sample line code for the companion ZapMate player and see how IPTV activation works. This
            is an educational demo — the code is created locally and no real channels are included.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-white/70">
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" /> No account required
            </span>
            <span className="flex items-center gap-2">
              <Wifi className="h-4 w-4 text-sky-300" aria-hidden="true" /> Instant activation demo
            </span>
            <span className="flex items-center gap-2">
              <Tv className="h-4 w-4 text-amber-300" aria-hidden="true" /> Works with any M3U player
            </span>
          </div>
        </div>
      </section>

      {/* Steps */}
      <section className="mt-10 grid gap-4 md:grid-cols-3" aria-label="How it works">
        {STEPS.map((step, i) => {
          const Icon = step.icon;
          return (
            <div key={step.title} className="v3-glass v3-card-in rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="v3-display text-3xl font-extrabold text-white/10">0{i + 1}</span>
              </div>
              <h2 className="mt-4 text-base font-semibold text-white">{step.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-white/55">{step.text}</p>
            </div>
          );
        })}
      </section>

      {/* Form / result */}
      <section className="mt-10 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]" aria-label="Get your demo line">
        <div className="v3-glass rounded-3xl p-5 md:p-7">
          {generated ? (
            <div data-testid="line-result" className="v3-pop-up">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-300">
                  <Check className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-lg font-semibold text-white">Your demo line is ready</h2>
                  <p className="text-xs text-white/45">
                    Plan: {PLANS.find((p) => p.value === generated.plan)?.label} · for {generated.name}
                  </p>
                </div>
              </div>

              <div className="mt-5 rounded-2xl border border-dashed border-amber-300/35 bg-black/30 p-4 sm:p-5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40">Activation code</p>
                <p
                  className="v3-display mt-2 break-all text-xl font-extrabold tracking-wide text-amber-200 sm:text-2xl"
                  data-testid="line-code"
                >
                  {generated.code}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    data-testid="copy-line"
                    onClick={copyCode}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-white/90"
                  >
                    {copied ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                    {copied ? "Copied!" : "Copy code"}
                  </button>
                  <button
                    type="button"
                    data-testid="new-line"
                    onClick={reset}
                    className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-4 py-2.5 text-sm font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    Generate another
                  </button>
                </div>
              </div>

              <dl className="mt-5 grid gap-2 text-sm sm:grid-cols-2">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-4 py-3">
                  <dt className="text-xs text-white/45">M3U link (sample format)</dt>
                  <dd className="mt-1 truncate font-mono text-xs text-white/75">https://demo.invalid/line/{generated.code}.m3u</dd>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-4 py-3">
                  <dt className="text-xs text-white/45">Saved to</dt>
                  <dd className="mt-1 text-xs text-white/75">This browser only (local demo)</dd>
                </div>
              </dl>
              <p className="mt-4 text-xs leading-relaxed text-white/40">
                Demo notice: this code is not a real IPTV subscription and the sample link is intentionally
                non-functional. Visit Settings → Data &amp; storage to clear locally saved data.
              </p>
            </div>
          ) : (
            <form onSubmit={submit} noValidate>
              <h2 className="text-lg font-semibold text-white">Get your free demo line</h2>
              <p className="mt-1 text-sm text-white/50">
                Choose a plan and tell us where to send your demo code. Takes about 10 seconds.
              </p>

              <fieldset className="mt-5">
                <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/45">Choose a plan</legend>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {PLANS.map((p) => {
                    const active = plan === p.value;
                    return (
                      <label
                        key={p.value}
                        className={cn(
                          "relative cursor-pointer rounded-2xl border p-3.5 transition",
                          active
                            ? "border-amber-300/60 bg-amber-300/10 shadow-[0_0_0_1px_rgba(252,211,77,0.35)]"
                            : "border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]"
                        )}
                      >
                        <input
                          type="radio"
                          name="plan"
                          value={p.value}
                          checked={active}
                          onChange={() => setPlan(p.value)}
                          className="sr-only"
                          data-testid={`plan-${p.value}`}
                        />
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-white">{p.label}</span>
                          {active ? <Check className="h-4 w-4 text-amber-300" aria-hidden="true" /> : null}
                        </span>
                        <span className="mt-1 block text-[11px] leading-snug text-white/50">{p.note}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-white/55">Your name (optional)</span>
                  <input
                    type="text"
                    name="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex"
                    autoComplete="name"
                    data-testid="line-name"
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
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? "line-email-error" : undefined}
                    data-testid="line-email"
                    className={cn(
                      "h-11 w-full rounded-xl border bg-white/[0.05] px-3.5 text-sm text-white placeholder-white/30 outline-none transition focus:bg-white/[0.08]",
                      error ? "border-red-400/60" : "border-white/10 focus:border-amber-300/50"
                    )}
                  />
                </label>
              </div>
              {error ? (
                <p id="line-email-error" role="alert" data-testid="line-error" className="mt-2 text-xs text-red-300">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                data-testid="line-submit"
                className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-amber-400 px-6 text-sm font-semibold text-black shadow-[0_10px_30px_rgba(251,191,36,0.25)] transition hover:bg-amber-300 active:scale-[0.99] sm:w-auto"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Get my free line
              </button>
              <p className="mt-3 text-xs text-white/35">
                No spam, no payment details. Demo only — nothing leaves your browser.
              </p>
            </form>
          )}
        </div>

        {/* Summary card */}
        <aside className="flex flex-col gap-4">
          <div className="v3-glass rounded-3xl p-5 md:p-6">
            <h2 className="text-base font-semibold text-white">What&apos;s included in the demo</h2>
            <ul className="mt-4 space-y-3 text-sm text-white/65">
              {[
                "Instant demo activation code",
                "Sample M3U link format",
                "Plan summary and renewal reminder",
                "Saved locally on this device",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-5 rounded-2xl border border-amber-300/20 bg-amber-300/[0.07] p-4 text-xs leading-relaxed text-amber-100/80">
              <strong className="font-semibold text-amber-200">Selected plan:</strong> {selectedPlan.label} —{" "}
              {selectedPlan.note}
            </div>
          </div>
          <div className="v3-glass rounded-3xl p-5 md:p-6">
            <h2 className="text-base font-semibold text-white">Prefer streaming instead?</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-white/55">
              Skip the player setup and stream movies and shows with our built-in player and public demo streams.
            </p>
            <a
              href="/"
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
            >
              Browse movies &amp; shows
            </a>
          </div>
        </aside>
      </section>

      {/* FAQ */}
      <section className="mx-auto mt-12 max-w-3xl" aria-labelledby="lines-faq-heading">
        <h2
          id="lines-faq-heading"
          className="mb-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-widest text-zinc-500"
        >
          <span>Free IPTV line FAQ</span>
          <span className="h-px flex-1 bg-white/[0.06]" />
        </h2>
        <div className="space-y-2.5">
          {FAQS.map((item) => (
            <details key={item.q} className="v3-faq group rounded-2xl border border-white/[0.07] bg-white/[0.035] px-5 py-4 open:border-white/[0.12] open:bg-white/[0.05]">
              <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm font-medium text-white/90">
                {item.q}
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-white/60 transition group-open:rotate-45">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="h-3.5 w-3.5" aria-hidden="true">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </span>
              </summary>
              <p className="mt-3 border-t border-white/[0.06] pt-3 text-sm leading-relaxed text-zinc-400">{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
