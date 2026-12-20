# Constitution Versioning Workflow

**Status:** Proposed — for review before repository submission

## 1. Purpose

This workflow defines how the WPJS Constitution is developed, versioned, assembled and maintained. It separates constitutional development from formal approval and adoption, while preserving a traceable history of every Topic and Clause.

## 2. Source of truth

The versioned Topic and Clause files are the source of truth. The assembled Constitution is an output of those files, not an independently maintained document.

**Branch to develop.**

**Merge to incorporate.**

**Version to preserve.**

**Adopt to confer authority.**

Each Topic has a stable Topic ID. Each Clause has its own Markdown file within the relevant Topic snapshot. Its visible Clause Label (such as T03-C09) identifies its position; Labels run sequentially from C01 without gaps or repetitions. The Topic index lists every Clause exactly once in numerical order, and filename, heading and index entry agree. The permanent Clause key, allocated exclusively by the GitHub App-backed automation during pull request processing, identifies the Clause independently of its Label. Renumbering, rewording, retitling, moving and carrying the same Clause into a snapshot preserve its key line exactly. A genuinely new or substantively replaced Clause has no key line until automation assigns one. Removed Clauses leave their issued keys in the append-only register, never to be reused. Consult the owner when identity is uncertain. Never manually generate, assign or modify a key line or edit the key register; removing a copied key from a new Clause or removing the key of an approved substantive replacement is required. The [mandatory repository instructions](AGENTS.md) govern contributor conduct; [Clause identification and numbering](docs/clause-identification.md) describes the implementation and review process. The Master Record Index (MRI) records Topic order, current working snapshot, latest numbered version and changes since that version.

## 3. BASE, MASTER and numbered editions

| Snapshot | Purpose | Change policy |
|---|---|---|
| BASE | Founding development of a Topic | Editable during its founding phase; preserved once superseded |
| MASTER | Continuing working snapshot of a Topic | Editable through reviewed pull requests |
| Numbered snapshot | Complete Topic as recorded for a specific Constitution edition | Preserved unchanged after the edition is established |
| Adopted edition | Numbered Constitution with formal constitutional authority | Superseded only through the applicable constitutional process |

MASTER is an explicit directory within each Topic, independent of the repository's Git default branch. The Git branch controls repository changes; MASTER identifies the current constitutional development material.

## 4. Founding development

Every founding Topic begins with BASE. Wording and structure from previous constitutions do not carry over automatically. During this phase, amendments are made to BASE through reviewed pull requests. Git records individual revisions; a new numbered snapshot is not needed for every change.

When the founding material warrants a first edition for use, establish that edition by recording a complete snapshot of every Topic from BASE. Initialise MASTER for each Topic from that numbered snapshot. Preserve BASE as the founding record and preserve the numbered snapshots unchanged. Copy existing Clause key lines exactly into V1 and MASTER, alongside their Clause files: creating a snapshot is not creating new Clause identities.

Number editions sequentially, starting at V1, followed by V2, V3 and so on. Use the matching directory names for every Topic included in an edition. Do not create MASTER directories during founding development; initialise them only when V1 is established.

```text
Before first edition:      After first edition:      After second edition:
T18-.../                   T18-.../                  T18-.../
  BASE/                      BASE/                     BASE/
                             V1/                       V1/
                             MASTER/                   V2/
                                                       MASTER/
```

## 5. Continuing development

MASTER is the permanent working source for subsequent editions. Every subsequent edition derives from MASTER, which starts from the preceding edition and incorporates reviewed changes. Development never restarts from BASE or modifies a preserved numbered snapshot.

```text
         BASE
           |
     Establish V1 ────────> V1
           |
         MASTER
           |
    Continue developing
           |
         MASTER
           |
    Continue developing
           |
         MASTER ──────────> V2
           |
    Continue developing
           |
         MASTER ──────────> V3
           |
    Continue developing
           |
          ...
```

Creating a numbered snapshot does not require creating a new MASTER directory. The existing MASTER continues from the material just recorded in that edition.

A new Topic begins with BASE, with its Constitutional Rationale recorded by Topic and Clause reference. When it first enters a numbered edition, create its matching numbered snapshot and initialise MASTER. Earlier editions remain unchanged. Every Clause carried forward retains its existing key line exactly; only a genuinely new or substantively replaced Clause is left keyless for allocation. The same founding workflow applies regardless of when a Topic is introduced.

## 6. Branching and review

Use native Git branches, not additional Topic snapshot directories. A branch is created from the repository's current default branch (`main` or `master`), which holds BASE during founding development and the constitutional MASTER directories thereafter. Each branch represents a coherent piece of work, which may concern one Topic, several Topics, rationale or repository architecture.

Branches allow independent and parallel development without changing the shared working material until review and merge. Review changes against the current default branch, resolve conflicts and verify cross-Topic consistency before merging. Merging incorporates the reviewed changes into BASE or MASTER; it does not create a numbered edition or confer constitutional authority.

```text
                      MASTER
                         |
              +----------+----------+
              |                     |
          Branch T05            Branch T13
              |                     |
       Continue developing   Continue developing
              |                     |
          Review / PR           Review / PR
              |                     |
              +-------- Merge ------+
                         |
                      MASTER
                         |
                 Continue developing
                         |
                      MASTER --------> V2
```

Branches may be developed and merged independently when compatible. Contributors need not maintain a local clone: GitHub's browser editor or a permitted remote development environment may be used instead, subject to repository access and review requirements.

### ChatGPT Chat and Work conversations

Maintain separate conversations for deliberation and implementation. Chat is used to explore constitutional requirements, debate principles, refine wording and agree changes. Work is used to implement agreed changes in the repository, create branches, verify results and prepare pull requests. This separation keeps implementation focused and avoids unnecessary repetition of deliberation in Work.

Provide Work with a self-contained plain-text instruction in a copyable code block under a clear task heading, beginning with `INSTRUCTION:`. Include agreed wording, scope, implementation constraints and verification requirements. Read and include the mandatory Clause identity and numbering rules from [AGENTS.md](AGENTS.md) in every instruction that creates or changes Clause files. Do not transfer unresolved deliberations into Work; return substantive questions to Chat. Contributors are not required to use ChatGPT: the same review and versioning rules apply regardless of development tools.

### Development and review cycle

1. Identify a constitutional requirement or proposed change.
2. Discuss and deliberate in Chat, agree wording and record significant reasoning in Constitutional Rationale where appropriate.
3. Prepare a self-contained Work instruction beginning with `INSTRUCTION:`.
4. Implement the agreed change on a separate Git branch against BASE during founding development or MASTER thereafter.
5. Update relevant indexes and development records (never the key register by hand); check sequential Labels, filenames, headings, index order, affected references and the working assembly. Keep existing key lines exactly; leave new or approved replacement Clauses keyless.
6. Open a pull request, including the proposed merge Message and Extended Description, for review and approval. Explain the identity of each changed Clause: retained, new, removed or substantively replaced.
7. Allow the App-backed assignment workflow to allocate keys and append register rows where needed. Review the App's commit and the validation and tests results at the current branch head. Inspect the key change report for intended retentions, relabellings, new keys and inactive keys; refer uncertain identity or recovery cases to the owner. A clean check does not replace semantic review.
8. Update a branch carrying App commits by merging the default branch rather than rebasing; preserve provenance and let automation revalidate. Resolve register conflicts only with the approved automated procedure under maintainer direction. Do not manually edit the register. Use a merge commit for a pull request that allocates keys.
9. After review and owner approval, merge the change into the repository's default branch.
10. Review the resulting working Constitution and continue developing.

Each meaningful check-in explains why the change is being made and what changed. Repository architecture changes and constitutional content changes should be separate pull requests. Constitutional Rationale is organised by Topic and Clause reference, and is excluded from the Constitution.

## 7. Version-driven development and edition synchronisation

Topics are permanent, continuously evolving components of the Constitution. They are never closed and do not require reopening. Constitutional development is version-driven, not time-driven: a date is metadata, not a version trigger.

When sufficient changes warrant a new edition for use, assign the next Constitution version number and take a complete snapshot of every included Topic from MASTER (or BASE for a Topic entering its first edition). Assign that same number to every Topic snapshot and assemble the numbered Constitution. Topics whose wording has not changed are carried forward unchanged and identified as such. Preserve every carried Clause's key line exactly, even when its Label has changed in the new working edition. The edition index records the included Topics in constitutional order; the edition number identifies their matching snapshots.

For example, Constitution V2 contains every included Topic at V2, regardless of whether its wording changed since V1. No mixed-version mapping is necessary. Capture the edition from one consistent repository revision so that concurrent changes cannot produce an inconsistent collection of snapshots.

Submit the numbered edition for the applicable approval and adoption process. Continue developing MASTER without waiting for approval or adoption. Numbered snapshots are preserved unchanged; subsequent changes are candidates for a later edition. Neither a branch merge nor elapsed time automatically triggers a new edition.

## 8. Assembly and publication

| Output | Source |
|---|---|
| Founding working Constitution | Latest founding Topic snapshots (BASE) |
| Continuing working Constitution | MASTER, with BASE for newly introduced Topics pending their first edition |
| Numbered Constitution | Matching numbered Topic snapshots and that edition's index |
| Current adopted Constitution | The numbered edition formally recorded as adopted |

The working Constitution reflects ongoing development and may contain proposed material. It must not be represented as the current binding Constitution merely because it is the latest working output.

Each numbered edition must be reproducible from its recorded repository state. After the edition creation changes are merged, create an annotated Git tag named `constitution-v1`, `constitution-v2`, and so on, pointing to the commit containing the complete numbered snapshots and edition index. Record the tag and commit identifier in the edition record (the tag target need not contain its own commit identifier). Do not move or reuse edition tags. Git tags supplement the preserved numbered snapshots; they do not replace them or confer constitutional authority. Protect edition tags against modification or deletion where repository permissions allow.

## 9. Approval and adoption

Repository review, edition creation, edition assembly, stakeholder approval, formal adoption and publication are distinct milestones. Merging a pull request does not confer constitutional authority. The applicable formal approval, adoption and commencement process is to be settled under T17 — Adoption, Amendment and Transition, and recorded independently of Git merge status.

MASTER may therefore be ahead of the latest adopted edition. The adopted edition remains authoritative until superseded through the applicable constitutional process.

Record the current adopted Constitution explicitly in `versions/current-status.md`, identifying its numbered edition, a link to its edition index, and the applicable adoption record and effective date. Until an edition is adopted, record that no edition has been adopted. Maintain the adoption history in the edition records under `versions/`. The MRI remains the Topic-level development register and should link to the current-status record rather than maintain a competing adoption designation. Update the designation only when an edition becomes authoritative under the applicable process in T17; neither a merge nor creation of a numbered edition changes it automatically.

### Illustrative current status record

The following example shows how the three independent positions are recorded in `versions/current-status.md`. These are illustrative values, not the actual current status of WPJS.

| Attribute | Illustrative value |
|---|---|
| Current adopted Constitution | V2 — link to edition index |
| Latest numbered edition | V3 — link to edition index |
| Current development source | MASTER |
| V3 adoption status | Pending |
| Adoption record | Reference to the decision adopting V2 |
| Effective date | Recorded commencement date of V2 |

```text
MASTER  ───────> Latest numbered edition: V3 (pending)
                         
V2      ───────> Current adopted Constitution
```

MASTER continues developing independently. V2 remains authoritative unless and until another numbered edition becomes effective under T17. The MRI links to this status record.

## 10. Repository records and controls

- `README.md`: repository overview and navigation; links to this workflow.
- `AGENTS.md`: mandatory rules for all contributors and AI agents.
- `docs/clause-identification.md`: technical documentation of the implemented Clause identification and numbering system.
- `versioning.md`: authoritative versioning workflow once approved for the repository.
- `design-principles.md`: project-wide design principles.
- `topics/`: BASE, MASTER and numbered Topic snapshots.
- `register/master-record-index.md`: current Topic order, working snapshots, latest numbered versions and changes since those versions.
- `register/clause-keys.md`: the automation-maintained, append-only register of every Clause key ever issued; contributors must never edit it manually.
- `versions/`: edition indexes, edition records and the authoritative current adopted edition designation in `versions/current-status.md`.
- `rationale/`: supporting constitutional reasoning and examples, excluded from the Constitution.
- `app/`: assembly and presentation application.
- `scripts/` and `tests/`: repository automation and its tests.
- `clause-keys.md`: the original Clause key specification and implementation design. Contributor recovery is governed by `AGENTS.md` and the current technical documentation; the earlier manual recovery guidance is not permission to edit key lines or register rows.

Edition creation must verify snapshot completeness, clause keys and sequential Clause Labels, Topic ordering, references, carry-forward status and reproducible assembly. Historical numbered snapshots must not be changed during ordinary development. The MRI and current status records must be updated when new editions or working snapshots are established.

## 11. Decision still to be settled

- Formal approval, adoption, commencement and publication process under T17.

This workflow documents the agreed BASE-to-MASTER model. It does not itself create MASTER directories, establish a numbered edition, change constitutional wording or implement application changes. Those operations require separate reviewed implementation work.
