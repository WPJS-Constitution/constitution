# Comments publisher

Publishes approved member comments from the private moderation repository `WPJS-Constitution/constitution-comments` to the public discussion issue for each Clause in this repository. Comments arrive in the moderation repository through the [comments Worker](../comments-worker/README.md).

It runs from the **Publish approved comments** workflow in `constitution-comments`. Adding the `approved` label to an issue there starts the workflow, and it can also be run by hand. The workflow checks out this repository's `main` branch and runs `node comments-publisher/cli.mjs`, so this code is reviewed and tested here before it is used.

## What a run does

A run publishes **every** open moderation issue labelled both `comment` and `approved`, oldest first. An approval is therefore never lost when two runs overlap.

For each issue:

1. **Checks:** the issue must have been opened by the Worker's App (`create-constitution-comment[bot]`). Its hidden `constitution-comment` payload is read, and the clause key must belong to a Clause in the current working snapshots.
2. **Discussion issue:** it finds the Clause's discussion issue in this repository, or creates it. A discussion issue has the `clause-discussion` label and the hidden line `<!-- clause-key: … -->` in its body. Its title is the Clause's current Label and title, updated if the Clause has been renumbered. It is kept open and locked, so only the App and maintainers can post.
3. **Comment:** it posts the comment with the name (or *A member*), the date submitted and the commit the member read. If the Clause's Label has changed since then, it says what the Label was. The text is shown literally, with no formatting, links, @mentions or issue references. The exact submission is kept in a hidden payload line, which the Builder will read. A hidden `comment-source` line records the moderation issue number, so a run that stops halfway never posts a comment twice.
4. **Moderation issue:** it links the published comment and closes the issue. If publishing fails, it explains why, removes `approved` and leaves the issue open. Fix the problem, then add `approved` again.

The run fails if any comment could not be published, so the failure also appears in the Actions tab.

## Finding discussions (no index file)

The discussion issues are the index. The Builder and this publisher list them with:

```
GET /repos/WPJS-Constitution/constitution/issues?labels=clause-discussion&state=all&per_page=100
```

Each issue's hidden key line identifies its Clause. With up to 100 issues per page, this is one request until 100 Clauses have discussions.

## Access

| Repository | Token | Access |
|---|---|---|
| `constitution` (public) | GitHub App **Publish Constitution Comment**, installed on this repository only | Issues: read and write. The run stops if the token reaches any other repository. |
| `constitution-comments` (private) | The workflow's own `GITHUB_TOKEN` | Contents: read; Issues: write |

`constitution-comments` holds the App's client ID in the variable `PUBLISHER_APP_CLIENT_ID` and its private key in the secret `PUBLISHER_APP_PRIVATE_KEY`.

## Tests

```sh
node --test "tests/comments-publisher/*.test.mjs"
```

The tests run against a stand-in for the GitHub API and a small Constitution repository, and they run in the `tests` check.
