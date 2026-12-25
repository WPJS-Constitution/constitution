# Clause identification and numbering

Read the [mandatory repository instructions](../AGENTS.md) before changing a Clause and follow the [Constitution Versioning Workflow](../versioning.md). This document describes the implemented system as inspected on 20 December 2026. The earlier [Clause Keys specification](../clause-keys.md) records the original design and migration; it is not permission to bypass the standing instructions, including in recovery.

## Identity and position

A permanent Clause key identifies a Clause; a Clause Label such as T03-C09 identifies its position in a particular constitutional snapshot. Labels start at C01 in every Topic and run in numerical order without gaps or repetitions. The filename, heading and index entry must agree. Each Clause must appear exactly once in the Topic index.

A key is an eight-character random identifier using the alphabet defined in [core.mjs](../scripts/clause-keys/core.mjs). The hidden HTML comment of the form `<!-- clause-key: ... -->` occupies the line directly under the heading. It does not form part of the visible constitutional wording. Index files do not carry keys.

| Drafting change | Required identity treatment |
|---|---|
| Renumber, reword, retitle or move the same Clause | Preserve its key line exactly |
| Carry the same Clause into a new snapshot | Preserve its key line exactly |
| Create a genuinely new Clause | Leave it keyless; remove a copied key line if using an old file as a template |
| Substantively replace a Clause | Remove its key line for automated allocation of a new key |
| Remove a Clause | Delete its file and index entry; leave the register untouched |

Ask the owner when a substantive amendment, split or combination leaves identity uncertain. The automation does not determine a Clause's essential meaning. A new key must never be generated, assigned or modified manually; an old key is never reused.

## App and workflow responsibilities

Allocation is performed by trusted repository automation and committed using the WPJS Clause Keys GitHub App installation token. The App is the exclusive allocation mechanism; the Constitution Builder only reads keys.

The [assignment workflow](../.github/workflows/clause-keys-assign.yml) listens to pull requests targeting `main` on opening, synchronising and reopening (`pull_request_target`). It also has a manual dispatch path for the original back-fill, run from `main`. The workflow uses base-revision scripts and reads the PR contents as data, with checkout credentials not persisted. It creates an installation token only when the assignment plan needs changes. No credential values belong in documentation or contributor commits.

The workflow calls [cli.mjs](../scripts/clause-keys/cli.mjs) and [assign.mjs](../scripts/clause-keys/assign.mjs):

1. Read the register and working snapshots identified by the Master Record Index, and any new snapshot sets.
2. Identify Clause files containing no key line. A malformed or duplicated key line is left for validation to report, not silently replaced.
3. Draw a key using Node's cryptographic `randomInt`; redraw if already encountered in the base register, branch register, any Clause file or the current allocation run.
4. Insert the key immediately below the heading and append a register row containing the key, Label at assignment and UTC date.
5. Commit the Clause files and register together through the GitHub API using the App token. [github.mjs](../scripts/clause-keys/github.mjs) updates the branch without forcing it; if the branch has advanced incompatibly, the update fails rather than overwriting work.

When no files need keys the plan is empty and no assignment commit is made. A successful assignment to an already-keyed branch does not regenerate keys. For same-repository PRs needing keys, the App writes to the PR branch; for forks needing keys it comments and fails the job, directing a maintainer to reopen the change from a repository branch.

## Register and snapshots

The [Clause key register](../register/clause-keys.md) is the append-only history of issued identities. Assigned Label and Date Assigned record the circumstances of allocation, not the current position. Never manually edit, reorder, delete or append rows; allocation is exclusively automated. A removed or replaced Clause's previous key remains registered and becomes inactive in the working Constitution, preventing reuse.

The same identity may legitimately appear in BASE, MASTER and numbered Topic versions. A snapshot is a record of a constitutional state, not an allocation event for every carried Clause. Preserve the key line in each copy of an existing Clause. Key uniqueness applies within the working Constitution and within each newly created snapshot set, not across Constitution versions containing the same Clause. Historical snapshots are protected by the frozen-snapshot check; earlier Constitution versions and superseded BASE snapshots are not changed to reflect current Labels.

## Validation and PR review

The read-only [validation workflow](../.github/workflows/clause-keys-validate.yml) runs on pull requests targeting and pushes to `main`. It checks the PR content using the base revision's validator where available (a bootstrap fallback exists for the initial architecture PR), and runs the branch's tests without write credentials. [validate.mjs](../scripts/clause-keys/validate.mjs) checks:

- Exactly one correctly formatted, registered key line immediately below each Clause heading; uniqueness within the checked set and no reuse of an inactive key.
- An append-only, well-formed register with unique keys; on PRs, commits adding register keys must be verified and authored by the configured App bot.
- Recognised Clause filenames, consistent Labels in file/heading/index, complete index links, and sequential numerical numbering.
- Preservation of frozen snapshots and separation of constitutional content from architecture changes.

The key change report lists keys kept at their existing Label, relabelled, new and inactive. Review this report alongside the diff and the stated intent of each change. A new key next to an inactive key may signal an accidentally dropped key line; the checks cannot decide whether the substantive meaning actually changed.

For read-only local validation in an ordinary Git clone with the current default branch available:

```text
node scripts/clause-keys/cli.mjs validate --base origin/main --head HEAD
```

This checks content; the provenance check is additionally performed by the PR workflow. Do not run local key generation or assignment commands as a contributor.

## Concurrent PRs and duplicate prevention

Independent PRs may receive keys concurrently. The allocator checks issued keys known to the base and branch plus the Clause files it reads, and the validator catches duplicate entries or duplicate keys within a checked set. There is no globally serialised reservation of keys across all open PRs in the inspected code.

Update the later branch by merging current `main`, not rebasing App commits. Preserve the verified App commits through a merge commit when merging a PR that allocated keys. Review checks at the updated head against the latest register. The original specification calls for the required `validate` and `tests` checks and an up-to-date branch ruleset; verify that these are enforced before relying on them.

When two branches have added different register rows, the CLI contains an automated conflict resolver backed by [register.mjs](../scripts/clause-keys/register.mjs). Under maintainer direction, in an ordinary merge of `main` into the PR branch, its `resolve-register` command preserves the main-side rows first, then branch rows whose keys are not already present. It does not allocate keys. Review the result and checks; do not hand-edit register rows. The resolver deduplicates by key and therefore is not a resolution of a true same-key collision.

## Stakeholder Comments

The [Constitution Builder](../app/README.md) submits the Clause key together with its displayed Label, source ref and commit. The [comments Worker](../comments-worker/README.md) files the submission for moderation; the [comments publisher](../comments-publisher/README.md) uses the key to locate the current Clause and its public `clause-discussion` issue. The actual [publisher code](../comments-publisher/publish.mjs) rejects duplicate discussion issues for one key, finds an existing discussion by its hidden key marker, and updates its title to the current Label and title when publishing. The Builder matches discussions by key across displayed versions.

This is why renumbering must preserve identity: changing the Label does not detach previously published Comments. A substantively replaced Clause receives a new identity; earlier Comments are not automatically transferred to it. A pending comment on a key with no current Clause cannot be published by the current publisher and requires moderation review.

## Error handling and recovery

- If assignment has not occurred, inspect the assignment run and check that the PR is an eligible same-repository branch. Re-run the relevant workflow or update/reopen the PR through the normal process under maintainer direction; do not invent a key.
- If the branch advanced during assignment, inspect the latest branch and re-run against its current state. Never force the App's commit onto a newer head.
- If validation reports malformed, unregistered, duplicated or unexpectedly changed keys, stop. Review the diff, register and key change report and consult the owner. Do not manually edit a key line or register row to make a check pass.
- For an ordinary register merge conflict, use only the repository's automated resolver under maintainer direction, then revalidate. For a genuine allocation collision, stop and escalate rather than deleting a register row or reassigning an established key manually.
- Do not merge until the owner has approved both the constitutional change and its identity treatment, with current validation results reviewed.

## Outstanding technical verification and decisions

- The source workflows and key modules are present, the existing register is populated, and the validation workflow on the inspected main commit succeeded. Live App installation permissions, organisation Actions policy, branch ruleset enforcement and runtime credential configuration were not independently inspected. No configuration values are reproduced here.
- The earlier specification describes deleting a conflicting branch register row to recover from an accidental same-key allocation. That is inconsistent with the approved no-manual-register-edit rule. An owner-approved automated recovery procedure for this rare collision remains to be established; no such procedure is claimed here. The same applies to deliberate recovery from malformed or accidentally lost existing keys.
- The validator reports identity changes but does not independently establish semantic continuity or prove that a kept key has not been deliberately transferred to different wording. Review remains mandatory.
- End-to-end live validation of future numbered snapshot creation and concurrent allocation under the current production ruleset has not been independently rerun in this documentation-only review.

No implementation or constitutional source changes are made by establishing these instructions.
