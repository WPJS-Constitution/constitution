// Publishes approved member comments from the private moderation repository
// to each Clause's discussion issue in the public repository. Run by the
// "Publish approved comments" workflow in constitution-comments; see README.md.

import { GitTree, KEY_RE, readClauses, workingSnapshots } from "../scripts/clause-keys/core.mjs";
import { call } from "../scripts/clause-keys/github.mjs";
import { decodePayload, encodePayload } from "../comments-worker/src/submission.mjs";

export const DISCUSSION_LABEL = "clause-discussion";
export const INTAKE_AUTHOR = "create-constitution-comment[bot]";
const DISCUSSION_KEY_RE = /^<!-- clause-key: ([2-9a-hjkmnp-z]{8}) -->$/m;
const sourceMarker = number => `<!-- comment-source: ${number} -->`;

async function all(token, path) {
  const items = [];
  for (let page = 1; ; page++) {
    const batch = await call(token, "GET", `${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`);
    items.push(...batch);
    if (batch.length < 100) return items;
  }
}

/** The Clause with this key in the working snapshots of the checked-out source. */
export function findClause(sourceDir, clauseKey) {
  const tree = new GitTree(sourceDir, "HEAD");
  const matches = readClauses(tree, workingSnapshots(tree)).filter(clause => clause.key === clauseKey);
  if (matches.length !== 1) throw new Error(`No current Clause has the key ${clauseKey}; it may have been retired.`);
  const [clause] = matches;
  return { label: clause.headingLabel, title: clause.headingTitle, path: clause.path };
}

// Shows member text literally on GitHub: no formatting, links, @mentions or
// issue references. The exact text is also kept in the payload line.
export function literal(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/[\\`*_{}[\]()#+\-.!|<>~=:]/g, "\\$&")
    .replace(/@/g, "@\u200b")
    .replace(/\\#/g, "\\#\u200b");
}

export function discussionTitle(clause) {
  return `${clause.label} \u2014 ${clause.title}`;
}

export function discussionBody(clause, clauseKey) {
  return [
    `Approved comments from members on Clause **${literal(discussionTitle(clause))}**, sent through the Constitution Builder.`,
    "",
    "Every comment is moderated before it appears here, and this issue is locked so that only approved comments are posted. If the Clause is renumbered, this issue stays with it.",
    "",
    `<!-- clause-key: ${clauseKey} -->`
  ].join("\n");
}

export function publicComment(payload, clause, sourceRepository, intakeNumber) {
  const who = payload.name ? `**${literal(payload.name)}**` : "_A member_";
  const shortSha = payload.sourceSha.slice(0, 7);
  const read = `read in \`${payload.sourceRef}\` at [\`${shortSha}\`](https://github.com/${sourceRepository}/tree/${payload.sourceSha})`;
  const then = payload.clauseLabel === clause.label ? "" : `, when this Clause was ${payload.clauseLabel}`;
  const quoted = literal(payload.comment).split("\n").map(line => (line ? `> ${line}` : ">"));
  return [
    `${who} \u00b7 ${payload.submittedAt.slice(0, 10)} \u00b7 ${read}${then}`,
    "",
    ...quoted,
    "",
    `<!-- constitution-comment: ${encodePayload(payload)} -->`,
    sourceMarker(intakeNumber)
  ].join("\n");
}

/** Discussion issues in the public repository, by clause key. */
async function loadDiscussions(token, repository) {
  const byKey = new Map();
  for (const issue of await all(token, `/repos/${repository}/issues?labels=${DISCUSSION_LABEL}&state=all`)) {
    const match = DISCUSSION_KEY_RE.exec(issue.body || "");
    if (!match) continue;
    if (byKey.has(match[1])) throw new Error(`Clause key ${match[1]} has two discussion issues: #${byKey.get(match[1]).number} and #${issue.number}.`);
    byKey.set(match[1], issue);
  }
  return byKey;
}

async function ensureLabel(token, repository) {
  const labels = await all(token, `/repos/${repository}/labels`);
  if (labels.some(label => label.name === DISCUSSION_LABEL)) return;
  await call(token, "POST", `/repos/${repository}/labels`, {
    name: DISCUSSION_LABEL, color: "0e8a16", description: "Approved member comments on one Clause"
  });
}

async function verifyReach(token, repository) {
  const { repositories } = await call(token, "GET", "/installation/repositories");
  const names = repositories.map(repo => repo.full_name);
  if (names.length !== 1 || names[0] !== repository) {
    throw new Error(`The publisher token reaches ${names.join(", ") || "no repositories"}, not only ${repository}.`);
  }
}

async function publishOne(issue, context, discussions) {
  const { publicToken, publicRepository, sourceDir } = context;
  if (issue.user?.login !== INTAKE_AUTHOR) throw new Error(`It was opened by ${issue.user?.login}, not by the comments Worker.`);
  const payload = decodePayload(issue.body || "");
  if (!KEY_RE.test(payload.clauseKey)) throw new Error(`Its clause key "${payload.clauseKey}" is not valid.`);
  const clause = findClause(sourceDir, payload.clauseKey);

  let discussion = discussions.get(payload.clauseKey);
  if (!discussion) {
    await ensureLabel(publicToken, publicRepository);
    discussion = await call(publicToken, "POST", `/repos/${publicRepository}/issues`, {
      title: discussionTitle(clause), body: discussionBody(clause, payload.clauseKey), labels: [DISCUSSION_LABEL]
    });
    discussions.set(payload.clauseKey, discussion);
  }
  // Follow renumbering and keep the discussion open.
  if (discussion.title !== discussionTitle(clause) || discussion.state !== "open") {
    discussion = await call(publicToken, "PATCH", `/repos/${publicRepository}/issues/${discussion.number}`, {
      title: discussionTitle(clause), state: "open"
    });
    discussions.set(payload.clauseKey, discussion);
  }

  // A run that stopped after posting must not post the comment twice.
  const existing = (await all(publicToken, `/repos/${publicRepository}/issues/${discussion.number}/comments`))
    .find(comment => (comment.body || "").includes(sourceMarker(issue.number)));
  const posted = existing || await call(publicToken, "POST", `/repos/${publicRepository}/issues/${discussion.number}/comments`, {
    body: publicComment(payload, clause, publicRepository, issue.number)
  });
  if (!discussion.locked) {
    await call(publicToken, "PUT", `/repos/${publicRepository}/issues/${discussion.number}/lock`, {});
    discussion.locked = true;
  }
  return posted.html_url;
}

/**
 * Publishes every open moderation issue labelled both "comment" and "approved".
 * Handling them all on each run means no approval is lost if runs overlap.
 */
export async function publishApproved(context, log = console.log) {
  const { privateToken, publicToken, intakeRepository, publicRepository } = context;
  const approved = (await all(privateToken, `/repos/${intakeRepository}/issues?labels=comment,approved&state=open`))
    .filter(issue => !issue.pull_request)
    .sort((a, b) => a.number - b.number);
  if (!approved.length) {
    log("No approved comments are waiting.");
    return { published: [], failed: [] };
  }

  await verifyReach(publicToken, publicRepository);
  const discussions = await loadDiscussions(publicToken, publicRepository);
  const published = [];
  const failed = [];
  for (const issue of approved) {
    const intake = `/repos/${intakeRepository}/issues/${issue.number}`;
    try {
      const url = await publishOne(issue, context, discussions);
      await call(privateToken, "POST", `${intake}/comments`, { body: `Published: ${url}` });
      await call(privateToken, "PATCH", intake, { state: "closed", state_reason: "completed" });
      published.push(issue.number);
      log(`#${issue.number}: published at ${url}`);
    } catch (error) {
      failed.push(issue.number);
      log(`#${issue.number}: not published. ${error.message}`);
      await call(privateToken, "POST", `${intake}/comments`, {
        body: `This comment could not be published: ${error.message}\n\nThe \`approved\` label has been removed. Fix the problem, then add \`approved\` again.`
      });
      await call(privateToken, "DELETE", `${intake}/labels/approved`);
    }
  }
  return { published, failed };
}
