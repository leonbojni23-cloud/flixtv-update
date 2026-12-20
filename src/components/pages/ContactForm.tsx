"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useUi } from "@/components/AppProviders";
import { cn } from "@/lib/format";

interface Fields {
  name: string;
  email: string;
  subject: string;
  message: string;
}

const EMPTY: Fields = { name: "", email: "", subject: "General question", message: "" };

const SUBJECTS = [
  "General question",
  "Bug report",
  "Feature idea",
  "Privacy / data request",
  "Partnership or feedback",
];

const MESSAGES_KEY = "bf_contact_messages";

function validEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
}

export function ContactForm() {
  const { toast } = useUi();
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Fields, string>>>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<{ ref: string; name: string } | null>(null);

  const update = (key: keyof Fields, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof Fields, string>> = {};
    if (fields.name.trim().length < 2) next.name = "Please enter your name (at least 2 characters).";
    if (!validEmail(fields.email)) next.email = "Enter a valid email address, like you@example.com.";
    if (!fields.subject.trim()) next.subject = "Pick a topic so we can route your message.";
    if (fields.message.trim().length < 10) next.message = "Tell us a little more — at least 10 characters.";
    if (fields.message.length > 2000) next.message = "Keep your message under 2,000 characters.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;
    if (!validate()) {
      toast("Please fix the highlighted fields.", "error");
      return;
    }
    setSending(true);
    // Demo only: nothing leaves the browser. Simulate a short send and keep a local copy.
    window.setTimeout(() => {
      const ref = `BF-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      try {
        const prev = JSON.parse(window.localStorage.getItem(MESSAGES_KEY) || "[]");
        const list = Array.isArray(prev) ? prev : [];
        list.unshift({ ...fields, ref, sentAt: new Date().toISOString() });
        window.localStorage.setItem(MESSAGES_KEY, JSON.stringify(list.slice(0, 10)));
      } catch {
        /* storage unavailable — still show success for the demo */
      }
      setSending(false);
      setSent({ ref, name: fields.name.trim().split(/\s+/)[0] || "there" });
      toast("Message received by the demo inbox.", "success");
    }, 500);
  };

  if (sent) {
    return (
      <div
        className="v3-glass v3-pop-up flex flex-col items-center rounded-3xl p-8 text-center md:p-10"
        data-testid="contact-success"
        role="status"
      >
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300">
          <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
        </span>
        <h2 className="v3-display mt-4 text-2xl font-extrabold tracking-tight text-white">
          Thanks, {sent.name} — message noted!
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-white/55">
          Your reference is{" "}
          <span className="font-mono font-semibold text-amber-200" data-testid="contact-ref">
            {sent.ref}
          </span>
          . This is an educational clone with no mail server, so your note was saved locally in this browser
          instead of being emailed. Nothing was sent over the network.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            data-testid="contact-reset"
            onClick={() => {
              setFields(EMPTY);
              setSent(null);
            }}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 text-sm font-semibold text-white transition hover:bg-white/12"
          >
            Send another message
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      data-testid="contact-form"
      className="v3-glass rounded-3xl p-6 md:p-8"
      aria-label="Contact form"
    >
      <h2 className="v3-display text-xl font-extrabold tracking-tight text-white md:text-2xl">Send us a message</h2>
      <p className="mt-1.5 text-sm text-white/50">
        Found a bug, have an idea or a question about the demo? Fill this in — it takes a minute.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Field
          id="contact-name"
          label="Your name"
          error={errors.name}
          input={
            <input
              id="contact-name"
              name="name"
              type="text"
              value={fields.name}
              onChange={(e) => update("name", e.target.value)}
              placeholder="Alex Carter"
              autoComplete="name"
              maxLength={60}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "contact-name-error" : undefined}
              className={inputClass(Boolean(errors.name))}
            />
          }
        />
        <Field
          id="contact-email"
          label="Email address"
          error={errors.email}
          input={
            <input
              id="contact-email"
              name="email"
              type="email"
              value={fields.email}
              onChange={(e) => update("email", e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              maxLength={120}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "contact-email-error" : undefined}
              className={inputClass(Boolean(errors.email))}
            />
          }
        />
      </div>

      <div className="mt-4">
        <Field
          id="contact-subject"
          label="Topic"
          error={errors.subject}
          input={
            <select
              id="contact-subject"
              name="subject"
              value={fields.subject}
              onChange={(e) => update("subject", e.target.value)}
              className={cn(inputClass(Boolean(errors.subject)), "v3-select appearance-none")}
            >
              {SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          }
        />
      </div>

      <div className="mt-4">
        <Field
          id="contact-message"
          label="Message"
          error={errors.message}
          hint={`${fields.message.length}/2000`}
          input={
            <textarea
              id="contact-message"
              name="message"
              rows={6}
              value={fields.message}
              onChange={(e) => update("message", e.target.value)}
              placeholder="Tell us what's on your mind…"
              maxLength={2000}
              aria-invalid={Boolean(errors.message)}
              aria-describedby={errors.message ? "contact-message-error" : undefined}
              className={cn(inputClass(Boolean(errors.message)), "h-auto resize-y py-3 leading-relaxed")}
            />
          }
        />
      </div>

      <div className="mt-5 flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-white/35">
          Demo form: your message is stored in this browser only and is never emailed.
        </p>
        <button
          type="submit"
          disabled={sending}
          data-testid="contact-submit"
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-amber-400 px-7 text-sm font-semibold text-black shadow-[0_10px_30px_rgba(251,191,36,0.25)] transition hover:bg-amber-300 active:scale-[0.99] disabled:cursor-wait disabled:opacity-70"
        >
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-4 w-4" aria-hidden="true" />
          )}
          {sending ? "Sending…" : "Send message"}
        </button>
      </div>
    </form>
  );
}

function inputClass(hasError: boolean): string {
  return cn(
    "h-12 w-full rounded-xl border bg-white/[0.05] px-4 text-sm text-white placeholder-white/30 outline-none transition focus:bg-white/[0.08]",
    hasError ? "border-red-400/60" : "border-white/10 focus:border-amber-300/50"
  );
}

function Field({
  id,
  label,
  error,
  hint,
  input,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  input: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <label htmlFor={id} className="block text-xs font-medium text-white/55">
          {label}
        </label>
        {hint ? <span className="text-[11px] tabular-nums text-white/30">{hint}</span> : null}
      </div>
      {input}
      {error ? (
        <p id={`${id}-error`} role="alert" data-testid={`${id}-error`} className="mt-1.5 text-xs text-red-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}
