import assert from "node:assert/strict";
import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { test } from "node:test";
import { createAppJwt, GitHubError, pkcs1PemToPkcs8Der } from "../../comments-worker/src/github.mjs";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const pkcs1Pem = privateKey.export({ type: "pkcs1", format: "pem" });
const decode = part => JSON.parse(Buffer.from(part, "base64url").toString("utf8"));

test("wraps a PKCS#1 key as the same key in PKCS#8", () => {
  const der = pkcs1PemToPkcs8Der(pkcs1Pem);
  assert.deepEqual(Buffer.from(der), privateKey.export({ type: "pkcs8", format: "der" }));
});

test("accepts a PKCS#1 key whose line breaks were lost", () => {
  const flattened = pkcs1Pem.replace(/\n(?!-----END)/g, " ");
  assert.deepEqual(Buffer.from(pkcs1PemToPkcs8Der(flattened)), privateKey.export({ type: "pkcs8", format: "der" }));
});

test("rejects a key that is not PKCS#1", () => {
  const pkcs8Pem = privateKey.export({ type: "pkcs8", format: "pem" });
  assert.throws(() => pkcs1PemToPkcs8Der(pkcs8Pem), GitHubError);
});

test("signs an RS256 App JWT that verifies against the public key", async () => {
  const now = Date.UTC(2026, 11, 19, 12, 0, 0);
  const jwt = await createAppJwt("6304180", pkcs1Pem, now);
  const [header, payload, signature] = jwt.split(".");
  assert.deepEqual(decode(header), { alg: "RS256", typ: "JWT" });
  assert.deepEqual(decode(payload), { iat: now / 1000 - 60, exp: now / 1000 + 480, iss: "6304180" });
  const valid = verify("sha256", Buffer.from(`${header}.${payload}`), createPublicKey(privateKey), Buffer.from(signature, "base64url"));
  assert.equal(valid, true);
});
