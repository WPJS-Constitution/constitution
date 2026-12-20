import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

import { DISCUSSION_LABEL, INTAKE_AUTHOR, literal, publishApproved } from "../../comments-publisher/publish.mjs";
import { decodePayload, formatIssue, validateSubmission } from "../../comments-worker/src/submission.mjs";
import { key, keyedRepo } from "../clause-keys/helpers.mjs";

const PRIVATE = "WPJS-Constitution/constitution-comments";
const PUBLIC = "WPJS-Constitution/constitution";
const SHA = "589642023a5d38674f2cd2553b48ca3a0ad7cabd";
const source = keyedRepo(); // T01-C01 Purpose = key(1) ... T02-C02 Voter roll = key(5)

/** An in-memory stand-in for the parts of the GitHub API the publisher uses. */
class FakeGitHub {
  constructor() {
    this.repos = { [PRIVATE]: { issues: [], labels: ["comment", "approved"] }, [PUBLIC]: { issues: [], labels: [] } };
    this.tokens = { "private-token": PRIVATE, "public-token": PUBLIC };
    this.reach = [PUBLIC];
    this.requests = [];
  }

  issue(repo, fields) {
    const issues = this.repos[repo].issues;
    const issue = { number: issues.length + 1, state: "open", locked: false, labels: [], comments: [], user: { login: INTAKE_AUTHOR }, ...fields };
    issues.push(issue);
    return issue;
  }

  view(repo, issue) {
    return {
      number: issue.number, title: issue.title, body: issue.body, state: issue.state, locked: issue.locked,
      user: issue.user, labels: issue.labels.map(name => ({ name })),
      html_url: `https://github.com/${repo}/issues/${issue.number}`
    };
  }

  async fetch(url, init) {
    const { pathname, searchParams } = new URL(url);
    const method = init.method;
    const body = init.body ? JSON.parse(init.body) : undefined;
    const token = init.headers.Authorization.replace("Bearer ", "");
    this.requests.push({ method, path: pathname + (searchParams.size ? `?${searchParams}` : ""), token, body });
    const reply = (status, value) => new Response(value === undefined ? null : JSON.stringify(value), { status });
    const page = list => {
      const size = Number(searchParams.get("per_page") || 30);
      const start = (Number(searchParams.get("page") || 1) - 1) * size;
      return reply(200, list.slice(start, start + size));
    };

    if (pathname === "/installation/repositories") return reply(200, { repositories: this.reach.map(full_name => ({ full_name })) });
    const match = pathname.match(/^\/repos\/([^/]+\/[^/]+)\/(issues|labels)(?:\/(\d+))?(?:\/(comments|lock|labels))?(?:\/([^/]+))?$/);
    if (!match) throw new Error(`Unexpected request ${method} ${pathname}`);
    const [, repo, kind, number, sub, subName] = match;
    if (this.tokens[token] !== repo) return reply(403, { message: "Resource not accessible by integration" });
    const state = this.repos[repo];

    if (kind === "labels") {
      if (method === "GET") return page(state.labels.map(name => ({ name })));
      state.labels.push(body.name);
      return reply(201, { name: body.name });
    }
    if (!number) {
      if (method === "POST") {
        const issue = this.issue(repo, { title: body.title, body: body.body, labels: body.labels, user: { login: "publish-constitution-comment[bot]" } });
        return reply(201, this.view(repo, issue));
      }
      const wanted = (searchParams.get("labels") || "").split(",").filter(Boolean);
      const status = searchParams.get("state");
      const list = state.issues
        .filter(issue => wanted.every(label => issue.labels.includes(label)))
        .filter(issue => status === "all" || issue.state === status);
      return page(list.map(issue => this.view(repo, issue)));
    }
    const issue = state.issues[Number(number) - 1];
    if (!sub && method === "PATCH") {
      Object.assign(issue, body);
      return reply(200, this.view(repo, issue));
    }
    if (sub === "lock") {
      issue.locked = true;
      return reply(204);
    }
    if (sub === "labels" && method === "DELETE") {
      issue.labels = issue.labels.filter(label => label !== subName);
      return reply(200, []);
    }
    if (sub === "comments" && method === "GET") return page(issue.comments);
    if (sub === "comments" && method === "POST") {
      const comment = { id: issue.comments.length + 1, body: body.body, html_url: `https://github.com/${repo}/issues/${issue.number}#issuecomment-${issue.comments.length + 1}` };
      issue.comments.push(comment);
      return reply(201, comment);
    }
    throw new Error(`Unexpected request ${method} ${pathname}`);
  }
}

let github;
let logs;
const realFetch = globalThis.fetch;

beforeEach(() => {
  github = new FakeGitHub();
  logs = [];
  globalThis.fetch = (url, init) => github.fetch(url, init);
});
afterEach(() => { globalThis.fetch = realFetch; });

function submit({ clauseKey = key(1), clauseLabel = "T01-C01", comment = "Please define \"member\".", name = "Jane", contact = "", approved = true, user } = {}) {
  const submission = validateSubmission({ clauseKey, clauseLabel, sourceRef: "main", sourceSha: SHA, comment, name, contact, turnstileToken: "t" });
  const { title, body, labels } = formatIssue(submission, "2026-12-20T09:30:00Z");
  return github.issue(PRIVATE, { title, body, labels: approved ? [...labels, "approved"] : labels, ...(user ? { user: { login: user } } : {}) });
}

const run = () => publishApproved({
  privateToken: "private-token", publicToken: "public-token",
  intakeRepository: PRIVATE, publicRepository: PUBLIC, sourceDir: source.path
}, line => logs.push(line));

const publicIssues = () => github.repos[PUBLIC].issues;

test("does nothing when no comment is approved", async () => {
  submit({ approved: false });
  assert.deepEqual(await run(), { published: [], failed: [] });
  assert.equal(github.requests.filter(request => request.token === "public-token").length, 0);
});

test("the first approved comment on a Clause creates its locked discussion issue", async () => {
  const intake = submit({ comment: "Please define \"member\".\n\nSee @octocat and #12." });
  assert.deepEqual(await run(), { published: [1], failed: [] });

  assert.deepEqual(github.repos[PUBLIC].labels, [DISCUSSION_LABEL]);
  const [discussion] = publicIssues();
  assert.equal(discussion.title, "T01-C01 \u2014 Purpose");
  assert.deepEqual(discussion.labels, [DISCUSSION_LABEL]);
  assert.match(discussion.body, new RegExp(`^<!-- clause-key: ${key(1)} -->$`, "m"));
  assert.equal(discussion.locked, true);

  const [comment] = discussion.comments;
  assert.match(comment.body, /^\*\*Jane\*\* · 2026-12-20 · read in `main` at \[`5896420`\]\(https:\/\/github\.com\/WPJS-Constitution\/constitution\/tree\/5896420/);
  assert.match(comment.body, /@\u200bocto/);
  assert.match(comment.body, /\\#\u200b12/);
  assert.match(comment.body, /^>$/m);
  assert.match(comment.body, /^<!-- comment-source: 1 -->$/m);
  assert.equal(decodePayload(comment.body).comment, "Please define \"member\".\n\nSee @octocat and #12.");

  assert.equal(intake.state, "closed");
  assert.equal(intake.state_reason, "completed");
  assert.equal(intake.comments[0].body, `Published: ${comment.html_url}`);
});

test("a contact given for moderation is never published", async () => {
  const intake = submit({ contact: "jane@example.co.za" });
  assert.match(intake.body, /jane@example\.co\.za/);
  assert.deepEqual(await run(), { published: [1], failed: [] });
  const [comment] = publicIssues()[0].comments;
  assert.equal(comment.body.includes("jane@example"), false);
  assert.equal(JSON.stringify(decodePayload(comment.body)).includes("jane@example"), false);
});

test("later comments on the same Clause go to the same issue", async () => {
  submit();
  await run();
  submit({ name: "", comment: "A second view." });
  submit({ clauseKey: key(4), clauseLabel: "T02-C01", comment: "On voting." });
  assert.deepEqual(await run(), { published: [2, 3], failed: [] });
  assert.equal(publicIssues().length, 2);
  assert.equal(publicIssues()[0].comments.length, 2);
  assert.match(publicIssues()[0].comments[1].body, /^_A member_ · /);
  assert.equal(publicIssues()[1].title, "T02-C01 \u2014 Electronic voting");
});

test("several approvals in one run are all published", async () => {
  submit();
  submit({ comment: "Another." });
  submit({ approved: false, comment: "Not yet approved." });
  assert.deepEqual(await run(), { published: [1, 2], failed: [] });
  assert.equal(github.repos[PRIVATE].issues[2].state, "open");
});

test("the discussion follows a renumbered Clause and stays open", async () => {
  github.issue(PUBLIC, {
    title: "T01-C09 \u2014 Old name", body: `Intro\n\n<!-- clause-key: ${key(1)} -->`,
    labels: [DISCUSSION_LABEL], state: "closed", locked: true, user: { login: "publish-constitution-comment[bot]" }
  });
  github.repos[PUBLIC].labels.push(DISCUSSION_LABEL);
  submit({ clauseLabel: "T01-C09" });
  assert.deepEqual(await run(), { published: [1], failed: [] });
  assert.equal(publicIssues().length, 1);
  assert.equal(publicIssues()[0].title, "T01-C01 \u2014 Purpose");
  assert.equal(publicIssues()[0].state, "open");
  assert.match(publicIssues()[0].comments[0].body, /, when this Clause was T01-C09$/m);
});

test("a comment already posted by an interrupted run is not posted again", async () => {
  submit();
  await run();
  const intake = github.repos[PRIVATE].issues[0];
  Object.assign(intake, { state: "open", labels: ["comment", "approved"] });
  assert.deepEqual(await run(), { published: [1], failed: [] });
  assert.equal(publicIssues()[0].comments.length, 1);
  assert.equal(intake.state, "closed");
});

for (const [description, options, reason] of [
  ["one not opened by the Worker", { user: "someone" }, /opened by someone, not by the comments Worker/],
  ["one for a retired Clause", { clauseKey: key(9) }, /No current Clause has the key/]
]) {
  test(`${description} is refused, the label removed and the rest still published`, async () => {
    const bad = submit(options);
    submit({ comment: "Fine." });
    assert.deepEqual(await run(), { published: [2], failed: [1] });
    assert.equal(bad.state, "open");
    assert.deepEqual(bad.labels, ["comment"]);
    assert.match(bad.comments[0].body, reason);
    assert.equal(publicIssues()[0].comments.length, 1);
  });
}

test("refuses a publisher token that reaches other repositories", async () => {
  github.reach = [PUBLIC, PRIVATE];
  submit();
  await assert.rejects(run(), /reaches .* not only WPJS-Constitution\/constitution/);
  assert.equal(publicIssues().length, 0);
});

test("refuses to guess between two discussion issues for one Clause", async () => {
  for (let i = 0; i < 2; i++) github.issue(PUBLIC, { title: "x", body: `<!-- clause-key: ${key(1)} -->`, labels: [DISCUSSION_LABEL] });
  submit();
  await assert.rejects(run(), /two discussion issues: #1 and #2/);
});

test("finds a discussion issue beyond the first page", async () => {
  for (let i = 0; i < 120; i++) github.issue(PUBLIC, { title: `x${i}`, body: `<!-- clause-key: ${key(100 + i)} -->`, labels: [DISCUSSION_LABEL] });
  github.issue(PUBLIC, { title: "T02-C02 \u2014 Voter roll", body: `<!-- clause-key: ${key(5)} -->`, labels: [DISCUSSION_LABEL] });
  github.repos[PUBLIC].labels.push(DISCUSSION_LABEL);
  submit({ clauseKey: key(5), clauseLabel: "T02-C02" });
  assert.deepEqual(await run(), { published: [1], failed: [] });
  assert.equal(publicIssues().length, 121);
  assert.equal(publicIssues()[120].comments.length, 1);
});

test("literal() leaves no Markdown, links or references active", () => {
  assert.equal(literal("*a* [b](c) <i> & #1 @x https://e.com"),
    "\\*a\\* \\[b\\]\\(c\\) \\<i\\> &amp; \\#\u200b1 @\u200bx https\\://e\\.com");
});
