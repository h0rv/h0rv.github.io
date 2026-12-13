# [horv.co](https://horv.co/)

Static site built with Astro. Reading and navigation work without JavaScript.

```sh
mise install && mise run install
mise run dev      # localhost:4321
DESIGN_MODE=1 mise run dev  # optional local design tools, press D
mise run fmt      # format + lint fixes (CI runs `mise run lint`)
mise run photos   # before committing photos: resize, strip GPS
mise run fonts    # optional: download the font lab for design mode
```

- `content/`: posts, photo rolls, mediashelf, projects, links
- `src/styles/tokens.css`: every design value (design mode saves here)
- `src/dev/`: design mode, font lab, photo script (dev only)
- `resume/`: resume source and PDF (`uv run resume.py`)

## Optional Spotify tracks

The homepage can show your five top tracks from the past four weeks. Visitors see track names, artists and links, not playback times. Without a Spotify connection, the section stays hidden.

1. Create a Web API app in the [Spotify dashboard](https://developer.spotify.com/dashboard). Register `http://127.0.0.1:4381/callback` as its redirect URI.
2. Sign in with `gh auth login`. Run `node src/dev/connect-spotify.mjs YOUR_CLIENT_ID` and open the printed URL. Spotify will ask for permission to read your top tracks and artists.
3. The helper saves `SPOTIFY_CLIENT_ID` as a GitHub Actions variable and `SPOTIFY_REFRESH_TOKEN` as a secret in `h0rv/h0rv.github.io`. Never commit the token. After the workflow is on `main`, run Deploy manually or wait for the daily build.

To disconnect, remove both settings, rebuild the site and revoke the app in Spotify.
