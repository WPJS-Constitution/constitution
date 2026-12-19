// Validating a member's comment and turning it into a moderation issue.

export const LIMITS = { comment: 4000, name: 80 };
export const TURNSTILE_ACTION = "clause-comment";

const CLAUSE_KEY = /^[2-9a-hjkmnp-z]{8}$/;
const CLAUSE_LABEL = /^T\d+-C\d+$/;
const SOURCE_REF = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const SOURCE_SHA = /^[0-9a-f]{40}$/;
// Control characters other than tab and newline.
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f]/g;

export class SubmissionError extends Error {}

function requireString(value, field) {
  if (typeof value !== "string") throw new SubmissionError(`The ${field} is missing.`);
  return value;
}

export function validateSubmission(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new SubmissionError("The request body must be a JSON object.");
  const clauseKey = requireString(data.clauseKey, "clause key");
  const clauseLabel = requireString(data.clauseLabel, "clause label");
  const sourceRef = requireString(data.sourceRef, "source reference");
  const sourceSha = requireString(data.sourceSha, "source commit");
  const turnstileToken = requireString(data.turnstileToken, "spam-check token");
  if (!CLAUSE_KEY.test(clauseKey)) throw new SubmissionError("The clause key is not valid.");
  if (!CLAUSE_LABEL.test(clauseLabel)) throw new SubmissionError("The clause label is not valid.");
  if (!SOURCE_REF.test(sourceRef)) throw new SubmissionError("The source reference is not valid.");
  if (!SOURCE_SHA.test(sourceSha)) throw new SubmissionError("The source commit is not valid.");
  if (!turnstileToken || turnstileToken.length > 2048) throw new SubmissionError("The spam-check token is not valid.");

  const comment = requireString(data.comment, "comment").replace(/\r\n?/g, "\n").replace(CONTROL, "").trim();
  if (!comment) throw new SubmissionError("The comment is empty.");
  if (comment.length > LIMITS.comment) throw new SubmissionError(`The comment is longer than ${LIMITS.comment} characters.`);

  const name = requireString(data.name ?? "", "name").replace(CONTROL, "").trim();
  if (/\n/.test(name)) throw new SubmissionError("The name must be on one line.");
  if (name.length > LIMITS.name) throw new SubmissionError(`The name is longer than ${LIMITS.name} characters.`);

  return { clauseKey, clauseLabel, sourceRef, sourceSha, comment, name, turnstileToken };
}

export function readRegisterKeys(registerMarkdown) {
  return new Set([...registerMarkdown.matchAll(/^\|\s*([2-9a-hjkmnp-z]{8})\s*\|/gm)].map(match => match[1]));
}

// For display only: stop Markdown formatting and @mentions in the name.
// The exact text is kept in the payload line.
function displayName(name) {
  return name.replace(/[\\`*_{}[\]<>()#+\-!|~]/g, "\\$&").replace(/@/g, "@\u200b");
}

export function encodePayload(payload) {
  let binary = "";
  for (const byte of new TextEncoder().encode(JSON.stringify(payload))) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function decodePayload(body) {
  const match = body.match(/^<!-- constitution-comment: ([A-Za-z0-9+/=]+) -->$/m);
  if (!match) throw new SubmissionError("The issue has no constitution-comment payload.");
  const bytes = Uint8Array.from(atob(match[1]), character => character.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

export function formatIssue(submission, submittedAt) {
  const { clauseKey, clauseLabel, sourceRef, sourceSha, comment, name } = submission;
  // A fence longer than any backtick run in the comment keeps it verbatim,
  // unrendered and free of working @mentions or links.
  const longestRun = Math.max(0, ...(comment.match(/`+/g) || []).map(run => run.length));
  const fence = "`".repeat(Math.max(3, longestRun + 1));
  const payload = { version: 1, clauseKey, clauseLabel, sourceRef, sourceSha, submittedAt, name, comment };
  return {
    title: `Comment on ${clauseLabel} (${clauseKey})`,
    labels: ["comment"],
    body: [
      `**Clause:** ${clauseLabel} (key \`${clauseKey}\`)`,
      `**Read in:** \`${sourceRef}\` at commit \`${sourceSha}\``,
      `**Submitted:** ${submittedAt}`,
      `**Name:** ${name ? displayName(name) : "_not given_"}`,
      "",
      "### Comment",
      "",
      `${fence}text`,
      comment,
      fence,
      "",
      "Add the `approved` label to publish this comment on the clause's public discussion issue.",
      "",
      `<!-- constitution-comment: ${encodePayload(payload)} -->`
    ].join("\n")
  };
}
