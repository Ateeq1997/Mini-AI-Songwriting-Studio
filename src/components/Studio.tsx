"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { post } from "@/lib/post";
import type { Generation, GenerationType } from "@/lib/types";
import { LyricsForm, PromptForm } from "./GeneratorForms";

const NAMES: Record<GenerationType, string> = { lyrics: "Lyrics", prompt: "Music prompt" };

// Fixed locale and time zone so server and browser render the same text.
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

function summary({ input }: Generation) {
  return String(input.topic ?? input.idea ?? "Untitled");
}

type Props = { email: string; initialCredits: number; initialHistory: Generation[] };

export default function Studio({ email, initialCredits, initialHistory }: Props) {
  const router = useRouter();
  const resultRef = useRef<HTMLElement>(null);
  const [tab, setTab] = useState<GenerationType>("lyrics");
  const [credits, setCredits] = useState(initialCredits);
  const [history, setHistory] = useState(initialHistory);
  const [selected, setSelected] = useState<Generation | null>(initialHistory[0] ?? null);
  const [loading, setLoading] = useState<GenerationType | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  function show(generation: Generation) {
    setSelected(generation);
    setCopied(false);
    setError("");
  }

  // On phones the result sits below the form, so bring it into view.
  const scrollToResult = () => resultRef.current?.scrollIntoView({ block: "nearest" });

  async function generate(type: GenerationType, input: unknown) {
    setLoading(type);
    setError("");
    scrollToResult();
    const result = await post<{ generation: Generation; credits: number }>(`/api/generate/${type}`, input);
    setLoading(null);
    if (result.error !== undefined) {
      if (result.status === 401) return router.replace("/login");
      setError(result.error);
      return;
    }
    setCredits(result.data.credits);
    setHistory((items) => [result.data.generation, ...items]);
    show(result.data.generation);
  }

  async function logout() {
    const result = await post("/api/auth/logout");
    if (result.error) return setError(result.error);
    router.replace("/login");
    router.refresh();
  }

  async function copy() {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(selected.output);
      setCopied(true);
    } catch {
      setError("Could not copy automatically. Select the text and copy it instead.");
    }
  }

  const formProps = { credits, loading: loading !== null, onGenerate: generate };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-5">
        <h1 className="font-display text-xl font-bold tracking-tight">Mini AI Songwriting Studio</h1>
        <div className="flex min-w-0 items-center gap-4 text-sm">
          <p aria-live="polite" className="whitespace-nowrap rounded-md bg-ink px-3 py-1.5 text-white">
            <strong className="tabular-nums">{credits}</strong> credits
          </p>
          <span className="hidden truncate text-muted sm:block">{email}</span>
          <button onClick={logout} className="min-h-11 cursor-pointer whitespace-nowrap font-semibold underline underline-offset-4">Log out</button>
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <section className="rounded-lg bg-sheet p-5 sm:p-7">
          <div className="mb-6 flex gap-6 border-b border-line">
            {(["lyrics", "prompt"] as const).map((type) => (
              <button
                key={type}
                onClick={() => setTab(type)}
                aria-pressed={tab === type}
                className={`-mb-px min-h-11 cursor-pointer border-b-2 font-display text-lg font-bold ${tab === type ? "border-accent" : "border-transparent text-muted hover:text-ink"}`}
              >
                {NAMES[type]}
              </button>
            ))}
          </div>
          {/* Both stay mounted so switching tabs keeps what was typed. */}
          <div hidden={tab !== "lyrics"}><LyricsForm {...formProps} /></div>
          <div hidden={tab !== "prompt"}><PromptForm {...formProps} /></div>
        </section>

        <section ref={resultRef} aria-live="polite" aria-busy={loading !== null} className="scroll-mt-4 rounded-lg bg-sheet p-5 sm:p-7 lg:min-h-96">
          {error && <p role="alert" className="mb-5 rounded-md border border-accent px-4 py-3 font-medium text-accent">{error}</p>}
          {loading ? (
            <div>
              <p className="font-medium">{loading === "lyrics" ? "Writing your lyrics…" : "Building your music prompt…"}</p>
              <p className="mt-1 text-muted">This can take up to 45 seconds.</p>
              <div aria-hidden className="mt-6 grid gap-3 motion-safe:animate-pulse">
                {["w-2/3", "w-5/6", "w-1/2", "w-3/4"].map((width) => <div key={width} className={`h-4 rounded bg-desk ${width}`} />)}
              </div>
            </div>
          ) : selected ? (
            <article>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold">{NAMES[selected.type]}</h2>
                  <p dir="auto" className="break-words text-sm text-muted">{summary(selected)}</p>
                </div>
                <button onClick={copy} className="min-h-11 shrink-0 cursor-pointer rounded-md border border-line px-4 text-sm font-semibold hover:border-ink">
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              {/* dir="auto" makes Urdu and Arabic lyrics read right to left. */}
              <p dir="auto" className="mt-5 whitespace-pre-wrap break-words text-[1.0625rem] leading-8">{selected.output}</p>
            </article>
          ) : (
            <div>
              <h2 className="font-display text-lg font-bold">Your result appears here</h2>
              <p className="mt-2 text-muted">Describe an idea in the form and generate something to get started.</p>
            </div>
          )}
        </section>
      </div>

      <section className="mt-10">
        <h2 className="font-display text-xl font-bold">History</h2>
        {history.length === 0 ? (
          <p className="mt-2 text-muted">Nothing yet. Everything you generate is saved here.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {history.map((item) => (
              <li key={item.id}>
                <button
                  onClick={() => { show(item); scrollToResult(); }}
                  aria-current={selected?.id === item.id}
                  className="grid w-full cursor-pointer gap-x-5 px-2 py-3.5 text-left hover:bg-sheet aria-[current=true]:bg-sheet sm:grid-cols-[7rem_minmax(0,1fr)_auto]"
                >
                  <span className="font-semibold">{NAMES[item.type]}</span>
                  <span dir="auto" className="truncate">{summary(item)}</span>
                  <span className="text-sm text-muted">{dateFormat.format(new Date(item.createdAt))}, {item.creditsUsed} credits</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
