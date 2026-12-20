# Repository development instructions

These instructions are mandatory for all contributors and AI agents working in this repository. Read them before preparing or implementing any change, including a Work instruction, and apply them when creating, amending, renumbering, moving, replacing or removing Clauses.

Follow the [Constitution Versioning Workflow](versioning.md) and [Clause identification and numbering](docs/clause-identification.md).

## Clause identity and numbering

- A Clause key establishes permanent identity; a Clause Label (for example T03-C09) establishes position within the Constitution. Renumbering a Clause does not change its identity.
- Never manually generate, assign or modify a line of the form `<!-- clause-key: ... -->`. The GitHub App-backed assignment automation is the exclusive mechanism for allocating Clause keys.
- Never manually edit `register/clause-keys.md`. Keys and register entries are maintained exclusively by automation.
- Preserve an existing Clause's key line exactly when renumbering, rewording, retitling, moving or carrying that Clause into a new snapshot.
- A genuinely new Clause must have no key line. If creating it by copying an existing Clause file, remove the copied key line.
- If a Clause is substantively replaced rather than amended, remove its key line so the GitHub App allocates a new key. If the distinction is uncertain, consult the repository owner before proceeding.
- To remove a Clause, delete its file and corresponding index entry; do not modify the key register. Clause keys must never be reused.
- Number each Topic's Clauses sequentially from C01 without gaps or repetitions. Its index must list every Clause exactly once, in numerical order. The filename, heading and index entry must carry the same Clause Label.
- When renumbering, update affected references in the working material. Do not alter frozen historical snapshots.
- Do not run allocation tools locally or repair key lines or register rows by hand. For merge conflicts use the repository's automated resolver only under the maintainer's direction; stop and escalate a collision or other unresolved identity error rather than changing the register manually.

## Development and review

- On every constitutional change, include these rules in the implementation instruction and report which Clauses retain their identity, are new, are removed or are substantively replaced.
- Keep constitutional content changes separate from repository architecture changes. A pull request changing `topics/` may change only `topics/`, `register/`, `rationale/` and `versions/`; this does not permit manual editing of the key register.
- Verify the Topic indexes, relevant references and working assembly; after the App has run, inspect the validation checks and key change report for unintended changes.
- Do not merge until the owner has reviewed and approved the change. Update branches carrying App commits by merging the current default branch rather than rebasing, and preserve App commit provenance when merging key-allocating pull requests.

These standing instructions govern contributor conduct, including recovery. Where the earlier [Clause Keys specification](clause-keys.md) describes manual recovery steps, do not treat them as permission to edit keys or the register. Refer unresolved cases to the owner.
