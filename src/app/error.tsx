"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-5 py-24">
      <h1 className="font-display text-3xl font-bold">This page could not load</h1>
      <p className="mt-3 text-muted">The database may be unavailable. Your saved work is not affected.</p>
      <button onClick={reset} className="button mt-6">Try again</button>
    </main>
  );
}
