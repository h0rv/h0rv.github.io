import { z } from "astro/zod";

const track = z.object({
  id: z.string().regex(/^[a-zA-Z0-9]+$/),
  name: z.string(),
  artists: z.array(z.object({ name: z.string() })),
});

// This runs during the static build. Only the track links and labels reach visitors.
export async function topTracks(): Promise<z.infer<typeof track>[]> {
  const { SPOTIFY_CLIENT_ID: clientId, SPOTIFY_REFRESH_TOKEN: refreshToken } = process.env;
  if (!clientId || !refreshToken) return [];
  try {
    const token = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken, client_id: clientId }),
      signal: AbortSignal.timeout(5000),
    });
    if (!token.ok) throw new Error();
    const { access_token } = z.object({ access_token: z.string() }).parse(await token.json());
    const response = await fetch("https://api.spotify.com/v1/me/top/tracks?time_range=short_term&limit=5", {
      headers: { Authorization: `Bearer ${access_token}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error();
    return z
      .object({ items: z.array(track) })
      .parse(await response.json())
      .items.slice(0, 5);
  } catch {
    console.warn("Spotify unavailable. Skipping top tracks. If this persists, reconnect Spotify.");
    return [];
  }
}
