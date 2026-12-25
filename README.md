# WPJS Constitution Project

This repository holds the versioned Topics and Clauses for developing a new Constitution for junior squash in the Western Cape.

The project is being developed Topic by Topic over time. The aim is a clear, outcome-led Constitution that serves junior squash and the people and organisations supporting it. King V is a governance reference point, not a template.

## Project Action Plan

The Action Plan is maintained separately in Google Drive. Add its link here when available. The Action Plan records the agreed process; this repository records Topic snapshots, Clause changes, version records, evidence references, and approval status.

## Working model

Follow the [Constitution Versioning Workflow](versioning.md).

- Branch to develop.
- Merge to incorporate.
- Version to preserve.
- Adopt to confer authority.

## Design outcomes under development

These are guiding outcomes, not adopted Clauses:

- Develop a stand-alone Constitution for a new WPJS body, grounded in the needs of junior squash in the Western Cape. Treat affiliation conditions as a separate external relationship; they do not automatically determine the Constitution's content, and the Constitution itself will not refer to WPS.
- Serve junior players and the wider junior squash community, including families, clubs, coaches, administrators, schools, and others who support junior squash.
- Make the Constitution a guide and framework for operational continuity and fair, transparent governance.
- Keep constitutional requirements distinct from operational policies. Policies explain implementation and cannot override the Constitution.
- Define the governance functions that need to be performed rather than assuming traditional committee roles.
- Make participation, meetings, and voting transparent and practical.
- Provide independent review or appeal so WPJS is not the final arbitrator of disputes about its own decisions.
- Put durable communications requirements in the Constitution and methods in policy, including email delivery tracking and regular review of email addresses.

Every outcome needs Topic-level development, consistency review, and the required approval before it becomes binding.

## Design principles

- [Project-wide design principles](design-principles.md), including: “Governance is not a Thoroughbred; it is a Clydesdale.”

## Clause keys

A permanent, hidden Clause key identifies a Clause independently of its sequential Clause Label (its position). The GitHub App-backed automation assigns keys to genuinely new or substantively replaced Clauses during the pull request process, records issued keys and validates the result. Existing Clauses retain their keys through renumbering and snapshots, so stakeholder Comments stay linked to the same Clause. Contributors must never allocate keys or manually edit the register.

- [Mandatory repository instructions](AGENTS.md) — rules for contributors and AI agents.
- [Clause identification and numbering](docs/clause-identification.md) — implemented automation, validation, review and recovery.
- [Clause Keys](clause-keys.md) — original specification and implementation design; the mandatory instructions govern contributor conduct.

## Repository guide

- [Preamble — BASE index](topics/T00-preamble/BASE/index.md)
- [Purpose, Status and Role of the Constitution — BASE index](topics/T01-purpose-role-authority/BASE/index.md)
- [Intention — BASE index](topics/T05-intention/BASE/index.md)
- [Authority, Accountability and Independent Review — BASE index](topics/T08-authority-accountability-independent-review/BASE/index.md)
- [Finances — BASE index](topics/T04-finances/BASE/index.md)
- [Financial Reporting — BASE index](topics/T06-financial-reporting/BASE/index.md)
- [Voting — BASE index](topics/T02-voting/BASE/index.md)
- [Meetings — BASE index](topics/T03-meetings/BASE/index.md)
- [Policies — BASE index](topics/T07-policies/BASE/index.md)
- [The Disciplinary Process — BASE index](topics/T09-the-disciplinary-process/BASE/index.md)
- [Remediation — BASE index](topics/T10-remediation/BASE/index.md)
- [Disciplinary — BASE index](topics/T11-disciplinary/BASE/index.md)
- [Appeals — BASE index](topics/T12-appeals/BASE/index.md)
- [Membership — BASE index](topics/T13-membership/BASE/index.md)
- [Governance and Operations — BASE index](topics/T14-governance-and-operations/BASE/index.md)
- [Safeguarding and Player Welfare — BASE index](topics/T15-safeguarding-and-player-welfare/BASE/index.md)
- [External Relationships and Affiliation — BASE index](topics/T16-external-relationships-and-affiliation/BASE/index.md)
- [Adoption, Amendment and Transition — BASE index](topics/T17-adoption-amendment-and-transition/BASE/index.md)
- [Dissolution and Succession — BASE index](topics/T18-dissolution-and-succession/BASE/index.md)
- [Constitutional Rationale](rationale/README.md) — reasoning and practical examples behind constitutional provisions
- [Master Record Index](register/master-record-index.md)
- [Current Constitution status](versions/current-status.md)

The versioned Topic and Clause files are the source of truth. The assembled Constitution is generated from those files.

## Current status

The Master Record Index lists 19 Topics. See the [current status record](versions/current-status.md) for the development source and Constitution version and adoption status.

## Finding issues

The [Issues](https://github.com/WPJS-Constitution/constitution/issues) list holds two kinds of issue, told apart by label:

- **Comment discussions**, labelled `clause-discussion`: one per Clause, opened by the comments publisher, holding its approved member comments and moderator replies.
- **Everything else**, such as defects labelled `bug`.

In GitHub's issue search, `label:clause-discussion` shows only the discussions. The same filter with a minus in front, `-label:clause-discussion`, shows everything *except* them:

- [Open comment discussions only](https://github.com/WPJS-Constitution/constitution/issues?q=is%3Aissue+is%3Aopen+label%3Aclause-discussion): `is:issue is:open label:clause-discussion`
- [Open issues without the comment discussions](https://github.com/WPJS-Constitution/constitution/issues?q=is%3Aissue+is%3Aopen+-label%3Aclause-discussion): `is:issue is:open -label:clause-discussion`

The minus works in front of any filter, for example `-label:bug`. Keep the `clause-discussion` label: the Builder and the comments publisher find the discussions by it.

## Review and approval

The repository is public so stakeholders can read the work. Proposed changes are submitted through pull requests and reviewed before they become part of the current draft. Contributors use their own GitHub accounts so changes and reviews are attributable.

Record stakeholder consultation, voting and adoption separately as described in the [Constitution Versioning Workflow](versioning.md).
