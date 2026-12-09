# Ayman's Color Mixer

A paint-mixing game made for Ayman Rahman. Tap colors by their names, drop
them into an Erlenmeyer flask (or a beaker, round flask or bowl) and watch
them blend like real paint. The app names the new color and says it out loud.

Live at [games.aymanrahman.com/color-mixer](https://games.aymanrahman.com/color-mixer),
one of the games listed on [games.aymanrahman.com](https://games.aymanrahman.com).

![Color Mixer On A Desktop, Light Theme](docs/screenshots/desktop-light.png)

| Phone, Light | Phone, Dark |
| --- | --- |
| ![Color Mixer On A Phone, Light Theme](docs/screenshots/phone-light.png) | ![Color Mixer On A Phone, Dark Theme](docs/screenshots/phone-dark.png) |

![Color Mixer On A Desktop, Dark Theme](docs/screenshots/desktop-dark.png)

## Features

- 263 named colors, from RGB and CMYK primaries to Bubblegum and Forest Green
- Paint-like mixing with [spectral.js](https://github.com/rvanwijnen/spectral.js)
  (Kubelka-Munk pigment mixing, MIT), nudged a little toward the red, yellow
  and blue color wheel, so blue and yellow make green and red and yellow make
  orange. Mixes whose colors cancel out, like cyan, magenta and yellow, turn
  dark and muddy the way real paint does
- The mix is matched to the nearest named color and described in words
- Moving liquid that rises with every drop, in four kinds of glassware
- A recorded voice for every color name, with the device voice as a fallback
- Search, color families, undo, and tap-to-copy hex and RGB codes
- The flask, its contents and the container choice are saved in the browser

## Run It Locally

```bash
npm install
npm run dev
```

Open [localhost:3210/color-mixer](http://localhost:3210/color-mixer).

## Voice Clips

Every color name is a short recording in `public/voice/`, made with Gemini
text-to-speech. To record them again (for a new voice, or after adding
colors), run this with `GEMINI_API_KEY` set:

```bash
node --env-file=../../.env.local scripts/generate-voices.mjs --force
```

Without `--force` it only records names that have no clip yet.

## Hosting

The app is built with `basePath` set to `/color-mixer` in
`src/lib/base-path.ts`, so it can sit beside other games on
`games.aymanrahman.com`. Deploy it to Vercel as its own project; the games
subdomain forwards `/color-mixer` to it. The games hub lives in its own
repository, [ayman-games](https://github.com/atikrahmanbd/ayman-games).

## Stack

Next.js 16, React 19, Tailwind CSS 4 and Phosphor Icons.
