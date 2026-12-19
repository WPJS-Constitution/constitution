import assert from "node:assert/strict";
import { test } from "node:test";
import { decodePayload, formatIssue, LIMITS, readRegisterKeys, SubmissionError, validateSubmission } from "../../comments-worker/src/submission.mjs";

const validInput = () => ({
  clauseKey: "79jc3ew6",
  clauseLabel: "T03-C02",
  sourceRef: "main",
  sourceSha: "e6e26aa0123456789abcdef0123456789abcdef0",
  comment: "  I think this clause should say \"must\".\r\nSecond line.  ",
  name: " Jane Member ",
  turnstileToken: "token-123"
});

test("accepts a valid submission and normalises the text", () => {
  const result = validateSubmission(validInput());
  assert.equal(result.comment, "I think this clause should say \"must\".\nSecond line.");
  assert.equal(result.name, "Jane Member");
});

test("the name is optional", () => {
  const input = validInput();
  delete input.name;
  assert.equal(validateSubmission(input).name, "");
});

test("strips control characters but keeps line breaks and tabs", () => {
  const result = validateSubmission({ ...validInput(), comment: "a\u0000b\tc\nd\u0007" });
  assert.equal(result.comment, "ab\tc\nd");
});

for (const [field, value] of [
  ["clauseKey", "79JC3EW6"], ["clauseKey", "79jc3ew0"], ["clauseKey", "79jc3ew"],
  ["clauseLabel", "T3-C2x"], ["sourceRef", "-main"], ["sourceRef", "a/b"],
  ["sourceSha", "e6e26aa"], ["turnstileToken", ""], ["comment", "   "],
  ["comment", "x".repeat(LIMITS.comment + 1)], ["name", "x".repeat(LIMITS.name + 1)],
  ["name", "Jane\nMember"], ["comment", 42]
]) {
  test(`rejects ${field} = ${JSON.stringify(value).slice(0, 30)}`, () => {
    assert.throws(() => validateSubmission({ ...validInput(), [field]: value }), SubmissionError);
  });
}

test("rejects a body that is not an object", () => {
  for (const body of [null, [], "text"]) assert.throws(() => validateSubmission(body), SubmissionError);
});

test("reads keys from the register table", () => {
  const register = "# Clause Key Register\n\n| Clause Key | Assigned Label | Date Assigned |\n|---|---|---|\n| h8rjs4s5 | T00-C01 | 2026-12-19 |\n| 79jc3ew6 | T03-C02 | 2026-12-19 |\n";
  assert.deepEqual([...readRegisterKeys(register)], ["h8rjs4s5", "79jc3ew6"]);
});

test("formats the moderation issue with an exact payload", () => {
  const submission = validateSubmission({ ...validInput(), name: "@octocat *Jane*" });
  const issue = formatIssue(submission, "2026-12-19T12:00:00Z");
  assert.equal(issue.title, "Comment on T03-C02 (79jc3ew6)");
  assert.deepEqual(issue.labels, ["comment"]);
  assert.match(issue.body, /\*\*Name:\*\* @\u200bocto/);
  assert.match(issue.body, /\\\*Jane\\\*/);
  assert.deepEqual(decodePayload(issue.body), {
    version: 1, clauseKey: "79jc3ew6", clauseLabel: "T03-C02", sourceRef: "main",
    sourceSha: submission.sourceSha, submittedAt: "2026-12-19T12:00:00Z",
    name: "@octocat *Jane*", comment: submission.comment
  });
});

test("fences the comment beyond its longest backtick run", () => {
  const comment = "Use ```` here — and ünïcödé, plus -->";
  const issue = formatIssue({ ...validateSubmission(validInput()), comment }, "2026-12-19T12:00:00Z");
  assert.ok(issue.body.includes("`````text\n" + comment + "\n`````\n"));
  assert.equal(decodePayload(issue.body).comment, comment);
});

test("says when no name was given", () => {
  const issue = formatIssue({ ...validateSubmission(validInput()), name: "" }, "2026-12-19T12:00:00Z");
  assert.match(issue.body, /\*\*Name:\*\* _not given_/);
});
