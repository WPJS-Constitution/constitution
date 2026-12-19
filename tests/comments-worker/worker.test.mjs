import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, test } from "node:test";
import worker from "../../comments-worker/src/worker.mjs";
import { decodePayload } from "../../comments-worker/src/submission.mjs";

const ORIGIN = "https://rob.co.za";
const SHA = "e6e26aa0123456789abcdef0123456789abcdef0";
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const REGISTER = "| Clause Key | Assigned Label | Date Assigned |\n|---|---|---|\n| 79jc3ew6 | T03-C02 | 2026-12-19 |\n";

let calls;
let rateLimitOk;
let responses;
const realFetch = globalThis.fetch;
const realConsoleError = console.error;

function env() {
  return {
    ALLOWED_ORIGINS: `${ORIGIN}, http://localhost:8000`,
    SOURCE_REPOSITORY: "WPJS-Constitution/constitution",
    INTAKE_REPOSITORY: "WPJS-Constitution/constitution-comments",
    GITHUB_APP_ID: "6304180",
    GITHUB_INSTALLATION_ID: "195018788",
    GITHUB_APP_PRIVATE_KEY: privateKey.export({ type: "pkcs1", format: "pem" }),
    TURNSTILE_SECRET_KEY: "turnstile-secret",
    COMMENT_RATE_LIMIT: { limit: async ({ key }) => { calls.push({ rateLimitKey: key }); return { success: rateLimitOk }; } }
  };
}

const jsonResponse = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

beforeEach(() => {
  calls = [];
  rateLimitOk = true;
  responses = {
    turnstile: () => jsonResponse(200, { success: true, action: "clause-comment", hostname: "rob.co.za" }),
    register: () => new Response(REGISTER, { status: 200 }),
    token: () => jsonResponse(201, { token: "ghs_installation", repositories: [{ full_name: "WPJS-Constitution/constitution-comments" }] }),
    issue: () => jsonResponse(201, { number: 7 })
  };
  globalThis.fetch = async (url, init = {}) => {
    const call = { url: String(url), init };
    calls.push(call);
    if (call.url.startsWith("https://challenges.cloudflare.com/")) return responses.turnstile(call);
    if (call.url.startsWith("https://raw.githubusercontent.com/")) return responses.register(call);
    if (call.url.endsWith("/access_tokens")) return responses.token(call);
    if (call.url.endsWith("/issues")) return responses.issue(call);
    throw new Error(`Unexpected fetch ${call.url}`);
  };
  console.error = () => {};
});

afterEach(() => {
  globalThis.fetch = realFetch;
  console.error = realConsoleError;
});

function post(body, { origin = ORIGIN, contentType = "application/json" } = {}) {
  const headers = { "Content-Type": contentType, "CF-Connecting-IP": "203.0.113.9" };
  if (origin) headers.Origin = origin;
  return new Request("https://constitution-comments.example.workers.dev/comments", {
    method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body)
  });
}

const submission = () => ({
  clauseKey: "79jc3ew6", clauseLabel: "T03-C02", sourceRef: "main", sourceSha: SHA,
  comment: "Please add a definition of \"member\".", name: "Jane", turnstileToken: "turnstile-token"
});

const fetchCalls = () => calls.filter(call => call.url);

test("files a valid comment as a labelled issue in the intake repository", async () => {
  const response = await worker.fetch(post(submission()), env());
  assert.equal(response.status, 201);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), ORIGIN);
  assert.equal((await response.json()).ok, true);

  assert.deepEqual(calls[0], { rateLimitKey: "203.0.113.9" });
  const [turnstile, register, token, issue] = fetchCalls();
  assert.deepEqual(JSON.parse(turnstile.init.body), { secret: "turnstile-secret", response: "turnstile-token", remoteip: "203.0.113.9" });
  assert.equal(register.url, `https://raw.githubusercontent.com/WPJS-Constitution/constitution/${SHA}/register/clause-keys.md`);
  assert.equal(token.url, "https://api.github.com/app/installations/195018788/access_tokens");
  assert.deepEqual(JSON.parse(token.init.body), { repositories: ["constitution-comments"], permissions: { issues: "write" } });
  assert.match(token.init.headers.Authorization, /^Bearer [\w-]+\.[\w-]+\.[\w-]+$/);
  assert.equal(issue.url, "https://api.github.com/repos/WPJS-Constitution/constitution-comments/issues");
  assert.equal(issue.init.headers.Authorization, "Bearer ghs_installation");
  const sent = JSON.parse(issue.init.body);
  assert.equal(sent.title, "Comment on T03-C02 (79jc3ew6)");
  assert.deepEqual(sent.labels, ["comment"]);
  const payload = decodePayload(sent.body);
  assert.equal(payload.comment, "Please add a definition of \"member\".");
  assert.match(payload.submittedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
});

test("answers the CORS preflight for an allowed origin only", async () => {
  const preflight = origin => new Request("https://w.example/comments", { method: "OPTIONS", headers: { Origin: origin } });
  const allowed = await worker.fetch(preflight("http://localhost:8000"), env());
  assert.equal(allowed.status, 204);
  assert.equal(allowed.headers.get("Access-Control-Allow-Origin"), "http://localhost:8000");
  assert.equal(allowed.headers.get("Access-Control-Allow-Methods"), "POST");
  assert.equal((await worker.fetch(preflight("https://evil.example"), env())).status, 403);
});

test("refuses posts from other origins without doing any work", async () => {
  for (const origin of ["https://evil.example", null]) {
    const response = await worker.fetch(post(submission(), { origin }), env());
    assert.equal(response.status, 403);
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), null);
  }
  assert.deepEqual(calls, []);
});

test("unknown paths and methods", async () => {
  assert.equal((await worker.fetch(new Request("https://w.example/"), env())).status, 404);
  assert.equal((await worker.fetch(new Request("https://w.example/comments", { headers: { Origin: ORIGIN } }), env())).status, 405);
});

test("rate-limited connections are refused before anything else", async () => {
  rateLimitOk = false;
  const response = await worker.fetch(post(submission()), env());
  assert.equal(response.status, 429);
  assert.deepEqual(fetchCalls(), []);
});

test("bad requests are refused before the spam check", async () => {
  const cases = [
    [post(submission(), { contentType: "text/plain" }), 415],
    [post("{not json"), 400],
    [post({ ...submission(), clauseKey: "nope" }), 400],
    [post({ ...submission(), comment: "x".repeat(25000) }), 413]
  ];
  for (const [request, status] of cases) {
    const response = await worker.fetch(request, env());
    assert.equal(response.status, status);
    assert.equal((await response.json()).ok, false);
  }
  assert.deepEqual(fetchCalls(), []);
});

for (const [description, result] of [
  ["failed", { success: false, action: "clause-comment", hostname: "rob.co.za" }],
  ["for another action", { success: true, action: "login", hostname: "rob.co.za" }],
  ["for another site", { success: true, action: "clause-comment", hostname: "evil.example" }]
]) {
  test(`a spam check that ${description} is refused`, async () => {
    responses.turnstile = () => jsonResponse(200, result);
    const response = await worker.fetch(post(submission()), env());
    assert.equal(response.status, 403);
    assert.equal(fetchCalls().length, 1);
  });
}

test("a clause key missing from the register is refused", async () => {
  responses.register = () => new Response("| Clause Key | Assigned Label | Date Assigned |\n|---|---|---|\n| h8rjs4s5 | T00-C01 | 2026-12-19 |\n");
  const response = await worker.fetch(post(submission()), env());
  assert.equal(response.status, 400);
  assert.equal(fetchCalls().length, 2);
});

test("an unknown source commit is refused", async () => {
  responses.register = () => new Response("404: Not Found", { status: 404 });
  assert.equal((await worker.fetch(post(submission()), env())).status, 400);
});

test("a token that reaches more than the intake repository is not used", async () => {
  responses.token = () => jsonResponse(201, { token: "ghs_x", repositories: [
    { full_name: "WPJS-Constitution/constitution-comments" }, { full_name: "WPJS-Constitution/constitution" }
  ] });
  const response = await worker.fetch(post(submission()), env());
  assert.equal(response.status, 502);
  assert.equal(fetchCalls().length, 3);
});

test("a GitHub failure gives a general error and does not leak details", async () => {
  responses.issue = () => jsonResponse(422, { message: "Validation Failed" });
  const response = await worker.fetch(post(submission()), env());
  assert.equal(response.status, 502);
  assert.doesNotMatch((await response.json()).error, /422|Validation/);
});
