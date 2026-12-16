// End-to-end API tests. They run the real built app and a real (embedded)
// Postgres. Only Gemini is replaced, by a fake server we can make fail on demand.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";

const APP = "http://localhost:3123";
let app, fakeGemini, dataDir;
let aiMode = "ok";
let aiCalls = 0;

const LYRICS = { topic: "Rain", genre: "Pop", mood: "Sad", language: "English" };
const PROMPT = { idea: "Sunrise", genre: "Pop", mood: "Happy", instruments: ["Piano"], vocals: "Duet", energy: "Upbeat" };

before(async () => {
  fakeGemini = http.createServer((req, res) => {
    aiCalls++;
    const isPrimary = req.url.includes("primary-model");
    const answer = (text, finishReason = "STOP") =>
      res.end(JSON.stringify({ candidates: [{ finishReason, content: { parts: [{ text: "hidden", thought: true }, { text }] } }] }));
    if (aiMode === "ok") setTimeout(() => answer("generated text"), 150);
    else if (aiMode.toString().startsWith("primary-")) {
      if (!isPrimary) answer("backup text");
      else if (aiMode === "primary-busy") { res.statusCode = 503; res.end("{}"); }
      // "primary-hangs": never answer
    }
    else if (aiMode === "cut-off") answer("half a so", "MAX_TOKENS");
    else if (aiMode === "empty") res.end("{}");
    else if (aiMode === "disconnect") req.socket.destroy();
    else { res.statusCode = aiMode; res.end("{}"); }
  });
  await new Promise((resolve) => fakeGemini.listen(0, "127.0.0.1", resolve));
  dataDir = await mkdtemp(path.join(os.tmpdir(), "studio-test-"));

  app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3123"], {
    env: {
      ...process.env,
      DATABASE_URL: "",
      LOCAL_DB_DIR: dataDir,
      GEMINI_API_KEY: "test-key",
      GEMINI_MODEL: "primary-model",
      GEMINI_FALLBACK_MODEL: "backup-model",
      GEMINI_BASE_URL: `http://127.0.0.1:${fakeGemini.address().port}`,
    },
    stdio: "ignore",
  });
  for (let i = 0; i < 60; i++) {
    if (await fetch(`${APP}/login`).then((r) => r.ok, () => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("The app did not start");
});

after(async () => {
  fakeGemini?.close();
  if (app) {
    const closed = new Promise((resolve) => app.once("exit", resolve));
    app.kill();
    await closed;
  }
  await rm(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

const send = (url, body, cookie = "") =>
  fetch(APP + url, { method: "POST", headers: { "Content-Type": "application/json", cookie }, body: JSON.stringify(body) });

let userCount = 0;
async function newUser() {
  const email = `user${++userCount}@example.com`;
  const res = await send("/api/auth/signup", { email, password: "password123" });
  assert.equal(res.status, 201);
  return { email, cookie: res.headers.get("set-cookie").split(";")[0], setCookie: res.headers.get("set-cookie") };
}

async function studio(cookie) {
  const html = await (await fetch(`${APP}/studio`, { headers: { cookie } })).text();
  return {
    credits: Number(html.match(/tabular-nums">(\d+)</)[1]),
    saved: (html.match(/aria-current=/g) ?? []).length,
  };
}

test("signup, login and logout", async () => {
  const { email, cookie, setCookie } = await newUser();
  assert.match(setCookie, /HttpOnly/i);
  assert.equal((await send("/api/auth/signup", { email, password: "password123" })).status, 409);
  assert.equal((await send("/api/auth/login", { email, password: "wrong-password" })).status, 401);
  assert.equal((await send("/api/auth/login", { email: email.toUpperCase(), password: "password123" })).status, 200);
  assert.equal((await send("/api/auth/logout", {}, cookie)).status, 200);
  assert.equal((await send("/api/generate/lyrics", LYRICS, cookie)).status, 401);
});

test("new users get 10 credits; lyrics cost 5, prompts cost 2, and both are saved", async () => {
  aiMode = "ok";
  const { cookie } = await newUser();
  assert.deepEqual(await studio(cookie), { credits: 10, saved: 0 });

  const lyrics = await (await send("/api/generate/lyrics", LYRICS, cookie)).json();
  assert.equal(lyrics.credits, 5);
  assert.equal(lyrics.generation.output, "generated text");

  const prompt = await (await send("/api/generate/prompt", PROMPT, cookie)).json();
  assert.equal(prompt.credits, 3);
  assert.deepEqual(prompt.generation.input, PROMPT);
  assert.deepEqual(await studio(cookie), { credits: 3, saved: 2 });
});

test("users without enough credits are refused before the AI is called", async () => {
  aiMode = "ok";
  const { cookie } = await newUser();
  await send("/api/generate/lyrics", LYRICS, cookie);
  await send("/api/generate/lyrics", LYRICS, cookie);
  const callsBefore = aiCalls;
  assert.equal((await send("/api/generate/prompt", PROMPT, cookie)).status, 402);
  assert.equal(aiCalls, callsBefore);
  assert.equal((await studio(cookie)).credits, 0);
});

test("failed AI requests cost nothing and save nothing", async () => {
  const { cookie } = await newUser();
  for (const mode of [400, 429, 500, "empty", "cut-off", "disconnect"]) {
    aiMode = mode;
    const res = await send("/api/generate/lyrics", LYRICS, cookie);
    assert.ok(res.status >= 500, `${mode} gave ${res.status}`);
    assert.match((await res.json()).error, /No credits were used/);
  }
  assert.deepEqual(await studio(cookie), { credits: 10, saved: 0 });
});

test("a busy or hanging main model falls back to the backup, charged once", async () => {
  const { cookie } = await newUser();
  for (const [mode, creditsLeft] of [["primary-busy", 5], ["primary-hangs", 0]]) {
    aiMode = mode;
    const result = await (await send("/api/generate/lyrics", LYRICS, cookie)).json();
    assert.equal(result.generation?.output, "backup text", mode);
    assert.equal(result.credits, creditsLeft);
  }
  assert.deepEqual(await studio(cookie), { credits: 0, saved: 2 });
});

test("simultaneous requests cannot overspend", async () => {
  aiMode = "ok";
  const { cookie } = await newUser();
  const results = await Promise.all(Array.from({ length: 5 }, () => send("/api/generate/lyrics", LYRICS, cookie)));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 200, 402, 402, 402]);
  assert.deepEqual(await studio(cookie), { credits: 0, saved: 2 });
});

test("bad input is rejected and history is private to each user", async () => {
  aiMode = "ok";
  const a = await newUser();
  const b = await newUser();
  assert.equal((await send("/api/generate/lyrics", { ...LYRICS, topic: "  " }, a.cookie)).status, 400);
  assert.equal((await send("/api/generate/prompt", { ...PROMPT, instruments: [] }, a.cookie)).status, 400);
  assert.equal((await send("/api/generate/lyrics", LYRICS)).status, 401);
  await send("/api/generate/lyrics", LYRICS, a.cookie);
  assert.equal((await studio(a.cookie)).saved, 1);
  assert.equal((await studio(b.cookie)).saved, 0);
});
