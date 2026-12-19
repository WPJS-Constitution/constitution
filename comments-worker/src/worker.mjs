// Cloudflare Worker: receives a member's comment on a Clause from the
// Constitution Builder and files it as an issue in the private moderation
// repository. See ../README.md.

import { createIssue, getInstallationToken, GitHubError } from "./github.mjs";
import { formatIssue, readRegisterKeys, SubmissionError, TURNSTILE_ACTION, validateSubmission } from "./submission.mjs";

const MAX_BODY_BYTES = 20000;
const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const REGISTER_PATH = "register/clause-keys.md";

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function allowedOrigins(env) {
  return env.ALLOWED_ORIGINS.split(",").map(origin => origin.trim()).filter(Boolean);
}

function json(status, body, origin) {
  const headers = { "Content-Type": "application/json; charset=utf-8", "Vary": "Origin" };
  if (origin) headers["Access-Control-Allow-Origin"] = origin;
  return new Response(JSON.stringify(body), { status, headers });
}

async function readJsonBody(request) {
  if (!(request.headers.get("Content-Type") || "").toLowerCase().startsWith("application/json")) {
    throw new HttpError(415, "Send the comment as JSON.");
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) throw new HttpError(413, "The comment is too large.");
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "The request body is not valid JSON.");
  }
}

async function verifyTurnstile(env, token, ip) {
  const response = await fetch(TURNSTILE_VERIFY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret: env.TURNSTILE_SECRET_KEY, response: token, remoteip: ip })
  });
  if (!response.ok) throw new HttpError(502, "The spam check could not be completed. Please try again.");
  const result = await response.json();
  const hostnames = allowedOrigins(env).map(origin => new URL(origin).hostname);
  if (!result.success || result.action !== TURNSTILE_ACTION || !hostnames.includes(result.hostname)) {
    throw new HttpError(403, "The spam check failed. Please reload the page and try again.");
  }
}

// The key must be in the Clause Key Register at the commit the member read,
// which also proves that commit exists in the source repository.
async function verifyClauseKey(env, submission) {
  const url = `https://raw.githubusercontent.com/${env.SOURCE_REPOSITORY}/${submission.sourceSha}/${REGISTER_PATH}`;
  const response = await fetch(url, { cf: { cacheTtl: 86400, cacheEverything: true } });
  if (response.status === 404) throw new HttpError(400, "The Constitution version you were reading could not be found.");
  if (!response.ok) throw new HttpError(502, "The clause could not be checked. Please try again.");
  if (!readRegisterKeys(await response.text()).has(submission.clauseKey)) {
    throw new HttpError(400, "That clause is not in the Clause Key Register.");
  }
}

async function handleComment(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "";
  const { success } = await env.COMMENT_RATE_LIMIT.limit({ key: ip });
  if (!success) throw new HttpError(429, "Too many comments from your connection. Please wait a minute and try again.");

  const submission = validateSubmission(await readJsonBody(request));
  await verifyTurnstile(env, submission.turnstileToken, ip);
  await verifyClauseKey(env, submission);

  const token = await getInstallationToken({
    appId: env.GITHUB_APP_ID,
    installationId: env.GITHUB_INSTALLATION_ID,
    privateKeyPem: env.GITHUB_APP_PRIVATE_KEY,
    repository: env.INTAKE_REPOSITORY
  });
  const submittedAt = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  await createIssue(env.INTAKE_REPOSITORY, token, formatIssue(submission, submittedAt));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/comments") return json(404, { ok: false, error: "Not found." });

    const requestOrigin = request.headers.get("Origin");
    const origin = allowedOrigins(env).includes(requestOrigin) ? requestOrigin : null;

    if (request.method === "OPTIONS") {
      if (!origin) return new Response(null, { status: 403 });
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "POST",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
          "Vary": "Origin"
        }
      });
    }
    if (request.method !== "POST") return json(405, { ok: false, error: "Use POST." }, origin);
    if (!origin) return json(403, { ok: false, error: "Comments are accepted only from the Constitution Builder." });

    try {
      await handleComment(request, env);
      return json(201, { ok: true, message: "Thank you. Your comment has been received and will appear once it has been approved." }, origin);
    } catch (error) {
      if (error instanceof HttpError) return json(error.status, { ok: false, error: error.message }, origin);
      if (error instanceof SubmissionError) return json(400, { ok: false, error: error.message }, origin);
      // Log the cause (never the comment itself) for the Worker's logs.
      console.error(error instanceof GitHubError ? error.message : error);
      return json(502, { ok: false, error: "Your comment could not be filed just now. Please try again later." }, origin);
    }
  }
};
