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
- Four ways to mix, each named after the real color model it follows:
  - **Traditional Color Wheel (RYB)**, the default: the art-class wheel, where
    blue and yellow make green and red, yellow and blue make brown. It uses the
    RYB color cube method from Gossett and Chen, *Paint Inspired Color
    Compositing* (2004), with the app's own paints as the primary corners and
    clear school-wheel greens, oranges and purples
  - **Printer Inks (CMY)**: cyan, magenta and yellow together make black
  - **Screen Light (RGB)**: red and green light make yellow, all three make white
  - **Real Paint (Pigment)**: a Kubelka-Munk simulation of real paint with
    [spectral.js](https://github.com/rvanwijnen/spectral.js) (MIT), where mixes
    of opposite colors turn dark and muddy
- Mixes are named from the [XKCD color survey](https://blog.xkcd.com/2010/05/03/color-survey-results/)
  (CC0), where hundreds of thousands of people named colors they saw, picking
  the closest name by CIEDE2000 color difference and leaving out names unfit for
  kids
- Moving liquid that rises with every drop, in four kinds of glassware
- A recorded voice for every color name, with the device voice as a fallback
- Search, color families, undo, and tap-to-copy hex and RGB codes
- The flask, its contents, the container and the mixing mode are saved in the
  browser

## Run It Locally

```bash
npm install
npm run dev
```

Open [localhost:3210/color-mixer](http://localhost:3210/color-mixer).

## Checking Every Mix

```bash
npm run check:mixes
```

This mixes every pair and every triple of the 263 colors in all four modes
(about 12 million mixes) and checks each result against written rules:
textbook mixes, the exact formulas for printer ink and screen light, paint
never getting lighter than its lightest color, opposite colors turning muddy,
neighboring colors blending to a hue between them, and every name belonging to
the same color family as the color it names. When no listed name fits, the mix
is called by its plain color, such as "Very Dark Yellow-Green". Add `--pairs`
for a quick run over pairs only.

```bash
npm run check:circles
```

This checks the Circles view: 60 random color sets for every size from 1 to
30 colors, in all four modes. Every overlap and the center must hold the mix of
exactly the right colors and drops, with a fitting name, and every spot drawn
on screen must show a defined mix.

## Voice Clips

Every color name, survey name, plain name and phrase is a short recording in
`public/voice/` (991 clips, about 17 minutes in all), made with the ElevenLabs
voice "Veda Sky - Sweet, Real & Interactive". To record them again (for a new
voice, or after adding colors), run this with `ELEVENLABS_API_KEY` set:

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
