# Mini AI Songwriting Studio

A small Next.js app that writes song lyrics and music-generation prompts with AI. Users sign up, get 10 credits, and can reopen everything they have generated.

**Live app:** https://mini-ai-songwriting-studio.vercel.app

**Stack:** Next.js 16, TypeScript, Tailwind CSS, PostgreSQL, Google Gemini API (free tier)

## Run it locally

You need Node.js 20.9 or newer and a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).

```bash
npm install
cp .env.example .env.local   # then set GEMINI_API_KEY
npm run dev
```

Open http://localhost:3000. With `DATABASE_URL` empty, the app uses an embedded Postgres ([PGlite](https://pglite.dev)) stored in `.data/`, so there is no database to install.

### Use a hosted database

1. Create a free Postgres database on Neon or Supabase.
2. Set `DATABASE_URL` in `.env.local`.
3. Run `npm run db:setup` once to create the tables.

### Deploy to Vercel

1. Create a free Neon or Supabase database and copy its **pooled** connection string.
2. Put it in `DATABASE_URL` in `.env.local` and run `npm run db:setup` to create the tables.
3. Import this repository in Vercel. The default build settings work.
4. Add `GEMINI_API_KEY` and `DATABASE_URL` as environment variables, then deploy.

## Why Google Gemini

Checked against each provider's documentation on 16 December 2026.

| Option | What we found | Decision |
| --- | --- | --- |
| **Gemini API** | `gemini-3.8-flash` is a stable model listed as "Free of charge" | **Chosen** |
| Groq | Its models page lists the Llama models as production, but its deprecations page gives them a shutdown date of 16 August 2026. GPT-OSS models remain available | Good backup |
| OpenRouter | `:free` models allow 20 requests a minute, and 50 a day for accounts with under $10 of purchased credits | Daily cap is low |
| Local model (Ollama) | No usage limits, but needs suitable hardware and cannot run on free Vercel hosting | Harder to review |

The same model handles both features, and the API is a single HTTP call, so no SDK is needed.

**Backup model:** during testing on 16 December 2026, `gemini-3.8-flash` was overloaded on the free tier. Three of four direct calls failed, with a 503 "high demand" error or no answer within 90 seconds. The app now gives it 18 seconds, then switches to `gemini-3.5-flash-lite`, which is lighter and also free.

Free-tier conditions to know about:

- Google uses free-tier prompts and responses to improve its products. The app sends only the song details, never the user's email.
- Google does not publish fixed request limits for this model. Your project's limits are shown in AI Studio. When a limit is reached, the app says so and charges nothing.

Sources: [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing), [Gemini rate limits](https://ai.google.dev/gemini-api/docs/rate-limits), [Groq models](https://console.groq.com/docs/models), [Groq deprecations](https://console.groq.com/docs/deprecations), [OpenRouter limits](https://openrouter.ai/docs/api/reference/limits)

## How credits work

Lyrics cost 5 credits and music prompts cost 2. For each request, the server:

1. Checks the session, the input and the balance. A user who cannot afford it is refused before the AI is called.
2. Calls Gemini. If it is busy, slow or unavailable, the server tries the backup model once. If there is still no complete answer, it stops here with nothing charged.
3. Deducts the credits and saves the result in **one SQL statement**, so both happen or neither does.

That statement only deducts when `credits >= cost`, so simultaneous requests cannot overspend. The database also rejects negative balances.

The trade-off is that if simultaneous requests exceed the balance, the extra AI answers are discarded. That wastes a free API call but never charges the user wrongly.

## Where things are

| Path | Purpose |
| --- | --- |
| `src/lib/ai.ts` | Gemini call, system prompts, AI error handling |
| `src/lib/api.ts` | Shared flow for both generate endpoints |
| `src/lib/generations.ts` | Charge-and-save query, history |
| `src/lib/auth.ts` | Password hashing and sessions |
| `src/lib/db.ts` | Database connection |
| `db/schema.sql` | Tables |
| `src/components/` | Forms, results and history |

Passwords are hashed with scrypt. Sessions use an HTTP-only cookie, and the database stores only a hash of the session token. The API key is read only in server code.

## Tests

```bash
npm test
```

This builds the app and tests it over HTTP with a real embedded Postgres. A fake Gemini server stands in for the AI so failures can be triggered on demand. The tests cover login, credit costs, insufficient credits, failed AI requests, switching to the backup model, simultaneous requests, and keeping each user's history private.

## Known limits

- There is no rate limiting on login or signup, and nothing stops someone creating several accounts for more credits. Both would need fixing before a public launch.
- History shows the latest 50 items.
