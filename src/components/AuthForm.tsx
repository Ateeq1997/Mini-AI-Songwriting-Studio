"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { post } from "@/lib/post";
import { COSTS } from "@/lib/types";

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const isSignup = mode === "signup";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const result = await post(`/api/auth/${mode}`, form);
    if (result.error) {
      setError(result.error);
      setLoading(false);
      return;
    }
    router.replace("/studio");
    router.refresh();
  }

  return (
    <main className="mx-auto grid min-h-dvh max-w-5xl content-center gap-10 px-5 py-12 md:grid-cols-2 md:gap-16">
      <div className="self-center">
        <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
          Mini AI Songwriting Studio
        </h1>
        <p className="mt-5 max-w-md text-lg text-muted">
          Turn an idea into full lyrics, or into a detailed prompt for an AI music generator.
        </p>
        <p className="mt-4 max-w-md text-muted">
          New accounts start with 10 credits. Lyrics cost {COSTS.lyrics} and music prompts cost {COSTS.prompt}.
        </p>
      </div>

      <form onSubmit={submit} className="self-center rounded-lg bg-sheet p-6 sm:p-8">
        <h2 className="font-display text-2xl font-bold">{isSignup ? "Create your account" : "Log in"}</h2>
        <label className="label mt-6">
          Email
          <input className="field" name="email" type="email" autoComplete="email" required />
        </label>
        <label className="label mt-4">
          Password
          <input
            className="field"
            name="password"
            type="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            minLength={8}
            maxLength={128}
            required
          />
          {isSignup && <span className="mt-1.5 block font-normal text-muted">At least 8 characters</span>}
        </label>
        {error && <p role="alert" className="mt-4 text-sm font-medium text-accent">{error}</p>}
        <button className="button mt-6" disabled={loading}>
          {loading ? "Please wait…" : isSignup ? "Sign up" : "Log in"}
        </button>
        <p className="mt-5 text-sm text-muted">
          {isSignup ? "Already have an account? " : "New here? "}
          <Link className="font-semibold text-ink underline underline-offset-4" href={isSignup ? "/login" : "/signup"}>
            {isSignup ? "Log in" : "Create an account"}
          </Link>
        </p>
      </form>
    </main>
  );
}
