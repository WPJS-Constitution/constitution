# Clause Keys

**Status:** approved specification, introduced with the clause key architecture. The refinements approved on 19 December 2026 are incorporated.

## Purpose and scope

Every Clause file carries a permanent, hidden **clause key**. The visible **Clause Label** (for example T03-C09) is a display number that may change, for example to keep a Topic numbered sequentially. The key identifies the Clause across renumbering, rewording, Topics and versions, so member comments and their Issues stay attached to it.

The Constitution Builder (`app/`) is a consumer of clause keys: it reads them and never creates, changes or records them. Generating, recording and validating keys belongs to this repository's automation.

In scope: key format and placement, Clause identity, the key register, automatic assignment and its authentication, validation including sequential numbering, concurrent pull requests, the implementation sequence and automated tests. Out of scope: Clause wording and the Builder's comment system.

## Key format and placement

A clause key is 8 characters drawn at random from a 31-character alphabet: lowercase letters and digits, without the look-alikes `0`, `o`, `1`, `l` and `i`.

- **Alphabet:** `23456789abcdefghjkmnpqrstuvwxyz`
- **Pattern:** `^[2-9a-hjkmnp-z]{8}$`
- **Randomness:** a cryptographically secure generator (Node's `crypto.randomInt`). Never derived from the Clause's Label, title or wording.
- **Space:** about 852 billion keys. The chance of any accidental clash among 2,000 keys is about 1 in 400,000; the register and checks below catch even that.

The key sits on its own line, directly under the Clause heading, as an HTML comment. It is invisible on GitHub and in the assembled Constitution.

```markdown
# T01-C05 — A new foundation
<!-- clause-key: k7f3a9mx -->

**Topic version:** BASE  
**Status:** Proposed

This Constitution is being created for a new WPJS body. …
```

Exactly one key line per Clause file, spelled exactly as shown: lowercase `clause-key`, one space after the colon, one space before `-->`. Topic `index.md` files carry no key.

## Clause identity

A Clause keeps its key for as long as it keeps its essential constitutional meaning, whatever happens to its Label, wording, title, Topic or position. A new Clause receives a new key. An existing key is never changed or reused, so renumbering preserves the key and every Issue linked to it.

| Change to a Clause | Key |
| --- | --- |
| Renumbered (Label changes) | Unchanged |
| Reworded or retitled, same essential meaning | Unchanged |
| Moved to another Topic or position | Unchanged |
| Carried into V1, MASTER, V2 and later snapshots | Copied exactly, never regenerated |
| New Clause | New key, assigned automatically |
| Substantively replaced (different essential meaning) | A new Clause: the key line is removed and a new key is assigned; the old key becomes inactive |
| Split into two | The part that keeps the essential meaning keeps the key; the other part is a new Clause |
| Two merged into one | The merged Clause keeps the key of the Clause whose meaning it carries; the other key becomes inactive |
| Removed | The key becomes inactive; the register is unchanged |

Whether a Clause's identity survives a substantive amendment is decided in pull request review, never by automated interpretation of the wording. To support that review, every pull request shows a key change report (see [Validation](#validation)).

## Key register

`register/clause-keys.md` records every key ever issued. Its presence there prevents the key being reused, permanently.

```markdown
# Clause Key Register

| Clause Key | Assigned Label | Date Assigned |
|---|---|---|
| k7f3a9mx | T01-C05 | 2026-12-20 |
| p4wz8rtc | T02-C14 | 2027-02-11 |
```

- **Clause Key:** the 8-character key.
- **Assigned Label:** the Clause Label when the key was issued. It is history and never updated.
- **Date Assigned:** the UTC date of issue, as `YYYY-MM-DD`.

The register is strictly append-only: an existing row is never modified, moved or deleted. Rows are added only by the key-assignment automation, in order of issue and, within one run, in Label order.

There is no status column. A key that no Clause in the working Constitution carries is implicitly inactive. It may still appear in historical snapshots, and its register row keeps it from ever being issued again. Removing a Clause therefore needs no register change.

The register is the authority for which keys have been issued. The Clause files are the authority for which Clause carries which key.

## Key assignment and authentication

Keys are generated only by automation, never by a person or by an AI drafting a Topic. Two workflows share one set of JavaScript modules in `scripts/clause-keys/` (Node built-ins only, no dependencies), which read repository files as data and never execute them.

| Workflow | Trigger | Credentials | What it does |
| --- | --- | --- | --- |
| `clause-keys-assign.yml` | `pull_request_target` (opened, synchronize, reopened) on pull requests to `main`; `workflow_dispatch` for the back-fill | GitHub App installation token, minted in this workflow only | Assigns keys to Clause files that have none and commits them to the pull request branch |
| `clause-keys-validate.yml` | `pull_request` on every pull request to `main`; `push` to `main` | Read-only `GITHUB_TOKEN`; no secrets | Runs the validation checks and the automated tests, and publishes the key change report |

### Assignment

1. Find Clause files with no key line in the working snapshots and in any snapshot the pull request creates.
2. For each, draw a key with `crypto.randomInt`, and draw again if it is already in the register on `main`, the register on the branch, or any Clause file.
3. Insert the key line directly under the Clause heading. Nothing else in the file changes.
4. Append one register row per key: key, current Label, UTC date.
5. Commit the files and register together as `Assign clause keys`, created through the GitHub API with the App token, so the commit is authored by the App and verified.

Assignment is idempotent: when every Clause already has a key it does nothing. So updating a pull request branch, or re-running the workflow, never regenerates a key. The App's commit starts the validation workflow on the new head commit, because commits made with an App token trigger workflows; commits made with `GITHUB_TOKEN` would not.

### Keeping write credentials away from untrusted code

- `pull_request_target` always runs the workflow file from `main`, and the workflow loads its scripts from `main`, so a pull request cannot change the code that holds the App token.
- The pull request's files are checked out into a separate folder with `persist-credentials: false` and are only parsed as Markdown, never executed, imported or installed.
- The App token is minted in the assignment job only, after the scripts are loaded from `main`, and is limited to this repository's contents and pull requests.
- The validation workflow holds no secrets. For content checks it runs the validator from `main` against the pull request's files, so a pull request cannot weaken the checks that judge it. The automated tests run the pull request's own scripts, which is safe because that job has no secrets.
- Third-party actions are pinned to full commit SHAs.
- Pull requests from forks receive no key commit. The assignment job comments that the Clauses need keys, and a maintainer re-opens the change from a branch in the repository.

## Owner setup

The repository owner establishes these; the workflows cannot create them.

**GitHub App, WPJS Clause Keys Bot**, owned by the WPJS-Constitution organisation:

| Setting | Value |
| --- | --- |
| Webhook | Inactive |
| Repository permission: Contents | Read and write |
| Repository permission: Pull requests | Read and write (to open the back-fill pull request and comment on fork pull requests) |
| Repository permission: Metadata | Read-only (required by GitHub) |
| All other permissions | No access |
| Where it can be installed | Only on this account |
| Installed on | `constitution` only |

This App is separate from any App that will post member comments, which is never given write access to Constitution content.

**Actions secrets and variables**, under Settings, then Secrets and variables, then Actions:

- Variable `CLAUSE_KEYS_APP_CLIENT_ID`: the App's Client ID.
- Secret `CLAUSE_KEYS_APP_PRIVATE_KEY`: the full contents of the App's private key file. Delete the downloaded file afterwards.

**Actions settings:** default workflow permissions set to read repository contents only.

**Actions policy**, under Settings, then Actions, then Policies, before the first pull request that adds a Clause. GitHub blocks the `pull_request_target` trigger in public repositories by default, so the assignment workflow cannot start on pull requests without it. Add one active policy that targets only `.github/workflows/clause-keys-assign.yml` and allows only the events `pull_request_target` and `workflow_dispatch`.

**Ruleset on `main`**, activated after PR 3 (see [Implementation sequence](#implementation-sequence)): add the required status checks `validate` and `tests`, with branches required to be up to date before merging. The existing rules (pull request required, no deletion, no force-push) stay.

## Validation

Validation checks the **working Constitution** (each Topic's working snapshot as listed in the branch's Master Record Index: BASE before V1, MASTER after), any **snapshot set the pull request creates** (for example every Topic's new V1 folder), and the register, comparing the branch with `main`. Because branches must be up to date with `main` before merging, the comparison always includes keys registered by previously merged pull requests.

Preserved snapshots are never re-scanned: the frozen check guarantees they are unchanged, and the register guarantees their keys are never reissued. The same key appearing in BASE, V1 and MASTER is expected, since it is the same Clause carried forward. Any failure names the file and key.

Run the checks locally with:

```text
node scripts/clause-keys/cli.mjs validate --base origin/main --head HEAD
```

### Keys

| Check | Fails when |
| --- | --- |
| Present | A Clause file has no key line, or more than one. |
| Format | A key does not match `^[2-9a-hjkmnp-z]{8}$`, the key line is misspelled, or it is not directly under the heading. |
| Unique within a set | Two Clause files in the working Constitution, or in one new snapshot set, share a key. |
| Registered | A key in a checked Clause file has no register row. |
| Not reused | A key that is registered but carried by no Clause in the working Constitution on `main` (inactive) appears in the branch's working Constitution. |
| Issued by automation | A commit in the pull request that adds register rows is not a verified commit authored by the WPJS Clause Keys Bot. |

### Register

| Check | Fails when |
| --- | --- |
| Append-only | Any row on `main` is missing, changed or moved on the branch, or a new row is placed before the last row from `main`. |
| Well-formed | A row does not have exactly the three columns with a valid key, Label and `YYYY-MM-DD` date, or a key appears in two rows. |

### Labels and numbering

Checked for each Topic in the working Constitution and in any new snapshot set.

| Check | Fails when |
| --- | --- |
| Recognised files | A `.md` file under `topics/` is neither `index.md` nor named `T??-C??-*.md`. |
| Label consistency | The file name, heading and Topic index link of a Clause do not carry the same Label, each followed by a title, or the Label's Topic does not match its folder. |
| Index complete | A Clause file is not linked from its Topic index exactly once, or an index link does not resolve. |
| Sequential numbering | Labels do not start at C01, have a gap, repeat, or are not listed in numerical order in the index. |

### Structure

| Check | Fails when |
| --- | --- |
| Frozen snapshots | A file in a numbered snapshot (V1, V2 and later), or in a BASE folder whose Topic already has a V1, is changed or deleted. |
| Content and architecture apart | A pull request changing `topics/` also changes anything outside `topics/`, `register/`, `rationale/` and `versions/` (version records are created with their snapshots); or one changing `.github/`, `scripts/`, `tests/`, `app/`, `versioning.md`, `README.md`, `design-principles.md` or `clause-keys.md` also changes `topics/`. |

### Key change report

Every run publishes a report in the pull request's check summary, for the reviewer who decides Clause identity: keys kept (with Label changes), keys newly assigned, and keys made inactive, each with its Label on `main` and on the branch. A renumbering should show only kept keys; a key made inactive next to a new key on the same Label is the signal to confirm a substantive replacement was intended.

The checks also run on every push to `main` as a final safety net.

## Concurrent pull requests

- **Up to date before merging.** The ruleset requires a branch to be up to date with `main`, so validation always runs against the latest register, including keys from pull requests merged meanwhile.
- **Updating a branch keeps its keys.** Merging `main` into a branch keeps the key lines already in its files. The assignment workflow runs again, finds every Clause keyed and does nothing. Update branches by merging `main`, not rebasing: rebasing rewrites the App's verified commits, and the Issued by automation check then rejects them. For the same reason, merge pull requests that add keys with a merge commit, not by squashing or rebasing.
- **Register conflicts.** Two pull requests that both add keys append rows at the end of the register, so the second to update gets a conflict there. Resolve it by keeping every row: `main`'s rows first, unchanged, then the branch's own. The append-only and registered checks reject any resolution that drops a row from either side. During the merge, run `node scripts/clause-keys/cli.mjs resolve-register` to do this. Git's built-in union merge is not used, because it would place the branch's rows before `main`'s.
- **Two pull requests draw the same key** (about 1 in 400,000). The later one fails Unique or Well-formed. Its row was added in that pull request, not on `main`, so it can still be removed: delete the duplicate row and the key line from that branch, and the workflow assigns a fresh key.
- **Forks.** No key commit is made; see [Key assignment and authentication](#key-assignment-and-authentication).

## Instruction for AI-drafted pull requests

AI models are poor at randomness and do not consult the register, so the AI that drafts a Topic never creates keys. Add this paragraph to every `INSTRUCTION:` that creates or changes Clause files:

```text
Clause keys and numbering:
- Never add, change, copy or move a line of the form
  <!-- clause-key: ... -->, and never edit register/clause-keys.md.
  Keys and register rows are created only by automation.
- A Clause keeps its key line exactly when it is renumbered,
  reworded, retitled, moved or carried into a new snapshot.
- A new Clause has no key line. If you create one by copying an
  existing file, delete the copied key line. If a Clause is
  substantively replaced, delete its key line so a new key is
  assigned.
- To remove a Clause, delete its file and its index entry. Do not
  touch the register.
- Number each Topic's Clauses from C01 with no gaps or repeats.
  The Topic index lists every Clause once, in numerical order.
  File name, heading and index entry carry the same Label.
- Scope: a pull request that changes topics/ may change only
  topics/, register/, rationale/ and versions/, and includes the Topic index,
  MRI row and rationale for the changed Clauses.
- In the pull request description, state for each changed Clause
  whether its essential meaning is unchanged (key kept) or
  substantively replaced (new key).
```

If the AI breaks the instruction, the validation checks block the pull request, and the key change report shows the reviewer what happened to each key.

## Implementation sequence

Three separate pull requests. None is merged without the owner's approval.

1. **PR 1, Architecture.** The two workflows, the `scripts/clause-keys/` scripts, the automated tests, an empty `register/clause-keys.md` (title and header row only), this specification, and the related changes to `versioning.md` and `README.md`. No file under `topics/` changes.
2. **Owner setup.** After PR 1 merges, the owner installs the App on this repository, adds the secret and variable, and adds the Actions policy (see [Owner setup](#owner-setup)).
3. **PR 2, Back-fill.** The owner runs the assignment workflow from the Actions tab. It creates the branch `assign-clause-keys` and a pull request with one commit, `Assign clause keys to existing Clauses`: one key line added to each existing Clause file and one register row each. Labels, wording and meaning are untouched.
4. **PR 3, Renumbering.** Close the gaps in T01, T03, T08 and T11 and update every reference to a changed Label, including cross-references in other Clauses, design notes and rationale. Every key is preserved, and the key change report shows only kept keys.
5. **Activation.** After PR 3 merges, the owner adds the required status checks and the up-to-date rule to the `main` ruleset (see [Owner setup](#owner-setup)).

### Clause numbering gaps at the start

On `main` at commit `232028b` (18 December 2026), four Topics had a missing Clause number. All Topics were on BASE and no numbered Constitution version existed, so keys could be introduced before V1.

| Topic | Clauses present | Highest number | Missing |
| --- | --- | --- | --- |
| T01 — Purpose, Status and Role of the Constitution | 5 | C06 | T01-C04 |
| T03 — Meetings | 16 | C17 | T03-C07 |
| T08 — Authority, Accountability and Independent Review | 11 | C12 | T08-C01 |
| T11 — Disciplinary | 14 | C15 | T11-C06 |

### Activating validation during the transition

The checks are complete from PR 1 and contain no migration exceptions, flags or dates. They become mandatory by an explicit owner step once the repository satisfies them.

| Stage | Expected check results | Required for merging |
| --- | --- | --- |
| PR 1 | Tests pass. Validating `main` reports 215 Clauses without keys and 4 Topics with gaps: the documented baseline. | No |
| PR 2 | All key and register checks pass. Sequential numbering still reports the 4 Topics with gaps. | No |
| PR 3 | Every check passes. | No |
| After activation | Every check passes on every pull request. | Yes |

No other pull request that touches `topics/` should be merged between PR 1 and activation, because nothing blocks a failing one then.

## Automated tests

The tests live in `tests/clause-keys/` and run with Node's built-in test runner in the validation workflow on every pull request, and locally with:

```text
node --test "tests/clause-keys/*.test.mjs"
```

Most tests build a small temporary Git repository with a `main` branch and a pull request branch from fixture Topics, then run the validator or the assigner exactly as the workflows do. Randomness is injected only in tests, so collisions can be forced. The workflows are also checked with `actionlint`.

| Area | Scenario | Expected |
| --- | --- | --- |
| Identity | Renumber T03-C08 to T03-C07, updating file name, heading and index | Passes; every key unchanged; report shows kept keys only |
| Identity | Renumbering drops a key line, and a new key is assigned | Report shows one key made inactive and one new key on the same Label |
| Identity | Clause moved to another Topic | Passes with its key unchanged |
| Keys | Two Clauses in the working Constitution share a key | Rejected: Unique |
| Keys | Same key in BASE, V1 and MASTER, and in a frozen snapshot | Passes: historical occurrences permitted |
| Keys | New Clause given a previously issued, now inactive key | Rejected: Not reused |
| Keys | Key missing, doubled, malformed or unregistered | Rejected: Present, Format or Registered |
| Keys | Register row added by a commit not authored by the App | Rejected: Issued by automation |
| Register | Existing row edited, deleted, reordered, or a row inserted above it | Rejected: Append-only |
| Register | Clause removed, register untouched | Passes; key reported inactive |
| Register | Duplicate key or malformed row | Rejected: Well-formed |
| Assignment | Pull request adds two Clauses without keys | Exactly two keys added, one line each, directly under the heading; two rows appended with Label and UTC date |
| Assignment | Run twice, or after the branch is updated from `main` | Second run changes nothing |
| Assignment | Random generator first returns an issued key | That key is redrawn |
| Assignment | Back-fill on a fixture of many keyless Clauses | Every Clause file gains exactly one line; nothing else changes |
| Numbering | Starts at C02, has a gap, repeats a Label, or index out of order | Rejected: Sequential numbering |
| Numbering | Clause missing from its index, listed twice, or link broken | Rejected: Index complete |
| Numbering | File name, heading and index disagree; Label in the wrong Topic folder; misnamed file | Rejected: Label consistency or Recognised files |
| Structure | File in V1, or in BASE after V1 exists, changed | Rejected: Frozen snapshots |
| Structure | New V1 snapshot set created from BASE | Checked as a new set; passes when complete |
| Structure | Pull request changes `topics/` and `.github/` | Rejected: Content and architecture apart |
| Concurrency | Two branches add keys; second updated from `main` with rows from both kept | Passes |
| Concurrency | Conflict resolution drops a row from either side | Rejected: Append-only or Registered |
| Concurrency | Branch behind `main` | Validation uses `main`'s register; up-to-date rule blocks merging |
| Safety | Assignment workflow inspected | Uses `pull_request_target`, loads scripts from `main`, never runs pull request code, mints the App token only in that job, pins actions by SHA |
| Safety | Validation workflow inspected | Holds no secrets; content checks use the validator from `main` |

Before PR 1, the full flow was exercised end to end in the sandbox repository `WPJS-Constitution/constitution-sandbox`:
- the back-fill run;
- the renumbering, with every key kept;
- a new Clause keyed by the App, and its key commit triggering re-validation;
- two concurrent pull requests with a register conflict;
- a pull request with a numbering gap, blocked after activation.
