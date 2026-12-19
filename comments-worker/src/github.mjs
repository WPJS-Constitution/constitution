// GitHub App authentication and issue creation for the comments Worker.
// Uses only Web APIs available in Cloudflare Workers (and Node 20+ for tests).

const API_ROOT = "https://api.github.com";
const API_HEADERS = {
  "Accept": "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "wpjs-comments-worker"
};

const RSA_ENCRYPTION_OID = [0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01];

export class GitHubError extends Error {}

function derLength(length) {
  if (length < 0x80) return [length];
  const bytes = [];
  for (let rest = length; rest > 0; rest >>= 8) bytes.unshift(rest & 0xff);
  return [0x80 | bytes.length, ...bytes];
}

function derElement(tag, content) {
  return [tag, ...derLength(content.length), ...content];
}

// GitHub issues App keys as PKCS#1 ("BEGIN RSA PRIVATE KEY"); Web Crypto imports
// only PKCS#8, so wrap the PKCS#1 key in a PKCS#8 PrivateKeyInfo structure.
export function pkcs1PemToPkcs8Der(pem) {
  const match = pem.match(/-----BEGIN RSA PRIVATE KEY-----([\s\S]+?)-----END RSA PRIVATE KEY-----/);
  if (!match) throw new GitHubError("The GitHub App private key is not a PKCS#1 PEM key (BEGIN RSA PRIVATE KEY), as GitHub issues it.");
  const pkcs1 = [...atob(match[1].replace(/\s+/g, ""))].map(character => character.charCodeAt(0));
  const version = [0x02, 0x01, 0x00];
  const algorithm = derElement(0x30, [...RSA_ENCRYPTION_OID, 0x05, 0x00]);
  return new Uint8Array(derElement(0x30, [...version, ...algorithm, ...derElement(0x04, pkcs1)]));
}

function base64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const encodeJson = value => base64Url(new TextEncoder().encode(JSON.stringify(value)));

export async function createAppJwt(appId, privateKeyPem, now = Date.now()) {
  const key = await crypto.subtle.importKey(
    "pkcs8", pkcs1PemToPkcs8Der(privateKeyPem),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]
  );
  const issuedAt = Math.floor(now / 1000) - 60; // allow for clock drift
  const unsigned = `${encodeJson({ alg: "RS256", typ: "JWT" })}.${encodeJson({ iat: issuedAt, exp: issuedAt + 540, iss: appId })}`;
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));
  return `${unsigned}.${base64Url(new Uint8Array(signature))}`;
}

async function githubRequest(path, token, body, description) {
  const response = await fetch(`${API_ROOT}${path}`, {
    method: "POST",
    headers: { ...API_HEADERS, "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    throw new GitHubError(`GitHub returned ${response.status} while ${description}: ${(await response.text()).slice(0, 300)}`);
  }
  return response.json();
}

// An installation token limited to the intake repository and to Issues, even
// if the App is later given more repositories or permissions.
export async function getInstallationToken({ appId, installationId, privateKeyPem, repository }) {
  const jwt = await createAppJwt(appId, privateKeyPem);
  const repositoryName = repository.split("/")[1];
  const result = await githubRequest(
    `/app/installations/${installationId}/access_tokens`, jwt,
    { repositories: [repositoryName], permissions: { issues: "write" } },
    "creating an installation token"
  );
  const reachable = (result.repositories || []).map(repo => repo.full_name);
  if (reachable.length !== 1 || reachable[0] !== repository) {
    throw new GitHubError(`The installation token reaches ${reachable.join(", ") || "no repositories"}, not only ${repository}.`);
  }
  return result.token;
}

export async function createIssue(repository, token, issue) {
  const created = await githubRequest(`/repos/${repository}/issues`, token, issue, `creating an issue in ${repository}`);
  return created.number;
}
