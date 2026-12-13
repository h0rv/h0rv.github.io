// Register http://127.0.0.1:4381/callback in the Spotify developer dashboard.
// Run: node src/dev/connect-spotify.mjs <client-id> (requires an authenticated gh CLI).
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";

const clientId = process.argv[2];
if (!clientId || !/^[a-zA-Z0-9]+$/.test(clientId)) throw new Error("Supply your Spotify app client ID.");
const repo = "h0rv/h0rv.github.io";
const redirect = "http://127.0.0.1:4381/callback";
const verifier = randomBytes(48).toString("base64url");
const state = randomBytes(32).toString("base64url");
const params = new URLSearchParams({
  response_type: "code",
  client_id: clientId,
  scope: "user-top-read",
  redirect_uri: redirect,
  code_challenge_method: "S256",
  code_challenge: createHash("sha256").update(verifier).digest("base64url"),
  state,
});

const server = createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, redirect);
  if (pathname !== "/callback" || searchParams.get("state") !== state) {
    res.writeHead(400).end();
    return;
  }
  server.close();
  const code = searchParams.get("code");
  if (!code) {
    res.end("Spotify access declined. Nothing changed.");
    return;
  }
  try {
    const response = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        code_verifier: verifier,
        client_id: clientId,
        redirect_uri: redirect,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error();
    const { refresh_token } = await response.json();
    if (typeof refresh_token !== "string" || !refresh_token) throw new Error();
    execFileSync("gh", ["secret", "set", "SPOTIFY_REFRESH_TOKEN", "-R", repo], { input: refresh_token });
    execFileSync("gh", ["variable", "set", "SPOTIFY_CLIENT_ID", "-R", repo, "--body", clientId]);
    res.end("Connected. Your next site build will publish your top tracks.");
  } catch {
    process.exitCode = 1;
    res.writeHead(500).end("Setup failed. Check Spotify app settings and GitHub CLI permissions.");
  }
});
server.listen(4381, "127.0.0.1", () => {
  console.log(
    `Open the link to publish your top tracks on ${repo}. GitHub Actions will store the refresh token as a secret.`,
  );
  console.log(`https://accounts.spotify.com/authorize?${params}`);
});
