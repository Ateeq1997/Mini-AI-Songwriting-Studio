"use client";

import type { FormEvent, ReactNode } from "react";
import { COSTS, type GenerationType } from "@/lib/types";

const GENRES = ["Pop", "Rap", "Rock", "R&B", "Country", "Electronic", "Folk", "Jazz", "Qawwali", "Bollywood"];
const MOODS = ["Happy", "Sad", "Romantic", "Energetic", "Calm", "Angry", "Hopeful", "Nostalgic"];
const LANGUAGES = ["English", "Urdu", "Hindi", "Punjabi", "Arabic", "Spanish", "French", "Turkish"];
const INSTRUMENTS = ["Piano", "Acoustic guitar", "Electric guitar", "Bass", "Drums", "Synth", "Strings", "Flute", "Tabla", "Saxophone"];
const VOCALS = ["Female vocals", "Male vocals", "Duet", "Choir", "Rap vocals", "Instrumental"];
const ENERGY = ["Slow and gentle", "Mid-tempo", "Upbeat", "Fast and intense"];

export type FormProps = {
  credits: number;
  loading: boolean;
  onGenerate: (type: GenerationType, input: unknown) => void;
};

function Select({ label, name, options }: { label: string; name: string; options: string[] }) {
  return (
    <label className="label">
      {label}
      <select className="field" name={name}>
        {options.map((option) => <option key={option}>{option}</option>)}
      </select>
    </label>
  );
}

function SubmitRow({ type, credits, loading, children }: Omit<FormProps, "onGenerate"> & { type: GenerationType; children: ReactNode }) {
  const missing = COSTS[type] - credits;
  return (
    <div>
      <button className="button" disabled={loading || missing > 0}>
        {loading ? "Generating…" : children}
      </button>
      <p className="mt-2 text-sm text-muted">
        {missing > 0
          ? `Not enough credits: this costs ${COSTS[type]} and you have ${credits}.`
          : `Costs ${COSTS[type]} credits, charged only if it works.`}
      </p>
    </div>
  );
}

export function LyricsForm({ onGenerate, ...status }: FormProps) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onGenerate("lyrics", Object.fromEntries(new FormData(event.currentTarget)));
  }
  return (
    <form onSubmit={submit} className="grid gap-5">
      <label className="label">
        Song topic or idea
        <textarea className="field min-h-28" name="topic" maxLength={500} required
          placeholder="A late train home after the last day of university" />
      </label>
      <div className="grid gap-5 sm:grid-cols-2">
        <Select label="Genre" name="genre" options={GENRES} />
        <Select label="Mood" name="mood" options={MOODS} />
      </div>
      <label className="label">
        Language
        <input className="field" name="language" list="languages" defaultValue="English" maxLength={40} required />
        <datalist id="languages">{LANGUAGES.map((name) => <option key={name} value={name} />)}</datalist>
      </label>
      <SubmitRow type="lyrics" {...status}>Generate Lyrics</SubmitRow>
    </form>
  );
}

export function PromptForm({ onGenerate, ...status }: FormProps) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onGenerate("prompt", { ...Object.fromEntries(form), instruments: form.getAll("instruments") });
  }
  return (
    <form onSubmit={submit} className="grid gap-5">
      <label className="label">
        Music idea
        <textarea className="field min-h-28" name="idea" maxLength={500} required
          placeholder="Driving along the coast at sunrise with the windows down" />
      </label>
      <div className="grid gap-5 sm:grid-cols-2">
        <Select label="Genre" name="genre" options={GENRES} />
        <Select label="Mood" name="mood" options={MOODS} />
        <Select label="Vocal style" name="vocals" options={VOCALS} />
        <Select label="Tempo or energy" name="energy" options={ENERGY} />
      </div>
      <fieldset>
        <legend className="label">Instruments (1 to 8)</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {INSTRUMENTS.map((name) => (
            <label key={name} className="flex min-h-11 cursor-pointer items-center rounded-md border border-line px-3 text-sm has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
              <input className="sr-only" type="checkbox" name="instruments" value={name} defaultChecked={name === "Piano"} />
              {name}
            </label>
          ))}
        </div>
      </fieldset>
      <SubmitRow type="prompt" {...status}>Generate Prompt</SubmitRow>
    </form>
  );
}
