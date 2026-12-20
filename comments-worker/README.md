# Comments Worker

A Cloudflare Worker that receives a member's comment on a Clause from the [Constitution Builder](../app/index.html) and files it as an issue in the private moderation repository `WPJS-Constitution/constitution-comments`. Members do not sign in. Nothing is published until the owner adds the `approved` label to the issue.

Plain JavaScript modules using only Web APIs, with no dependencies. Tests use Node's built-in test runner.

## What it does with a comment

`POST /comments`, from an allowed origin only:

1. **Rate limit:** at most 5 comments a minute from one IP address (Workers rate-limiting binding). The IP address is not stored.
2. **Validation:** every field is checked. Control characters are stripped; the comment is limited to 4,000 characters and the name to 80. The contact is optional; if given, it must be an email address or a phone number of 9 to 15 digits, up to 100 characters.
3. **Spam check:** the Cloudflare Turnstile token must verify, with action `clause-comment` and a hostname of an allowed origin.
4. **Clause check:** the clause key must be in `register/clause-keys.md` at the commit the member read. This also proves the commit exists.
5. **Issue:** an installation token for the GitHub App *Create Constitution Comment* is minted for this request only, narrowed to `constitution-comments` with Issues write access. The Worker refuses the token if it reaches any other repository. The issue gets the `comment` label.

The issue shows the clause, the commit read, the time submitted (UTC), the name and the contact, and the comment inside a code fence. The fence keeps the text exact and stops Markdown, links and @mentions from working. Its last line, `<!-- constitution-comment: … -->`, holds every field except the contact as Base64-encoded JSON, so the approval Action can read the submission exactly. The contact is kept out of it because the publisher copies that line into the public discussion; it appears only on the private issue, for the moderator to use if the comment is rejected.

### Request

```json
{
  "clauseKey": "79jc3ew6",
  "clauseLabel": "T03-C02",
  "sourceRef": "main",
  "sourceSha": "<40-character commit SHA the Builder assembled from>",
  "comment": "The member's comment",
  "name": "Optional name, or empty",
  "contact": "Optional email address or phone number, or empty; never published",
  "turnstileToken": "<token from the Turnstile widget>"
}
```

### Responses

The response body is JSON: `{ "ok": true, "message": … }` or `{ "ok": false, "error": … }`. Every message is written to be shown to the member as it is.

| Status | Meaning |
|---|---|
| 201 | Filed for moderation |
| 400 | Invalid field, unknown clause key or unknown commit |
| 403 | Origin not allowed, or the spam check failed |
| 413 / 415 | Body too large, or not JSON |
| 429 | Rate limit reached |
| 502 | Turnstile or GitHub failed. The cause goes to the Worker's logs, never the comment text. |

## Configuration

Non-secret settings are in [`wrangler.toml`](wrangler.toml): the allowed origins, the source and intake repositories, the App ID and the installation ID.

Secrets are set in Cloudflare and are never committed:

| Secret | Value |
|---|---|
| `GITHUB_APP_PRIVATE_KEY` | The App's private key: the `.pem` file exactly as GitHub downloads it (PKCS#1). The Worker converts it itself. |
| `TURNSTILE_SECRET_KEY` | The Turnstile widget's secret key |

## Tests

```sh
node --test "tests/comments-worker/*.test.mjs"
```

These run in the `tests` check on every pull request. To check the configuration and bundle without deploying, run `npx wrangler deploy --dry-run` in this folder.
