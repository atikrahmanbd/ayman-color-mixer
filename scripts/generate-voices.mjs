// Records One Spoken Clip Per Color Name, Survey Name, Plain Name and Fixed Phrase Into public/voice/,
// With The ElevenLabs Voice "Veda Sky - Sweet, Real & Interactive".
// Run: node --env-file=../../.env.local scripts/generate-voices.mjs [--force]  (LIMIT=5 Records Five Clips)
// Existing Clips Are Skipped, So A Rate-Limited Run Can Simply Be Started Again.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const VOICE_ID = "ufIE5LzEQaxC6o6nZyLw";
const MODEL = "eleven_multilingual_v2";
// One Fixed Seed and Fixed Settings Keep Every Clip In The Same Steady Voice
const SEED = Number(process.env.SEED ?? 7);
const VOICE_SETTINGS = { stability: 0.6, similarity_boost: 0.8, style: 0.2, use_speaker_boost: true };
const PARALLEL = 4;
const OUT_DIR = process.env.VOICE_DIR ?? new URL("../public/voice/", import.meta.url).pathname;
const NAME_FILES = ["../src/lib/colors.ts", "../src/lib/xkcd-colors.ts"].map((path) => new URL(path, import.meta.url).pathname);
// Plain Names Like "Dark Soft Pink-Red" That Mixes Get When No Listed Name Fits; npm run check:mixes -- --plain-names=scripts/plain-names.json Refreshes It
const PLAIN_NAMES_FILE = new URL("./plain-names.json", import.meta.url).pathname;
const PHRASES = ["Your Mix Looks Like", "Your Color Is", "It Is Empty. Add A Color!"];

const apiKey = process.env.ELEVENLABS_API_KEY;
if (!apiKey) {
  console.error("ELEVENLABS_API_KEY Is Not Set");
  process.exit(1);
}

const force = process.argv.includes("--force");
const limit = Number(process.env.LIMIT ?? Infinity);
const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

function listedNames() {
  return NAME_FILES.flatMap((file) => [...readFileSync(file, "utf8").matchAll(/([A-Z][A-Za-z' -]*[A-Za-z]):[0-9a-f]{6}/g)].map((match) => match[1].trim()));
}

function plainNames() {
  return existsSync(PLAIN_NAMES_FILE) ? JSON.parse(readFileSync(PLAIN_NAMES_FILE, "utf8")) : [];
}

// Spoken As A Short Sentence ("Purply pink.") So Every Clip Ends With The Same Gentle Fall
const spokenText = (text) => {
  const sentence = text.toLowerCase().replace(/^./, (letter) => letter.toUpperCase());
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
};

async function speak(text) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": apiKey, "content-type": "application/json" },
      body: JSON.stringify({ text: spokenText(text), model_id: MODEL, seed: SEED, voice_settings: VOICE_SETTINGS }),
    });
    if (response.ok) return { audio: Buffer.from(await response.arrayBuffer()), cost: Number(response.headers.get("character-cost") ?? 0) };
    console.warn(`Attempt ${attempt} For "${text}" Failed: ${response.status} ${(await response.text()).slice(0, 160)}`);
    await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
  }
  throw new Error(`Could Not Record "${text}"`);
}

function saveClip(audio, target) {
  const mp3Path = target.replace(/\.m4a$/, ".mp3");
  writeFileSync(mp3Path, audio);
  execFileSync("afconvert", ["-f", "m4af", "-d", "aac", "-b", "64000", mp3Path, target]);
  rmSync(mp3Path);
}

mkdirSync(OUT_DIR, { recursive: true });
const targetOf = (text) => join(OUT_DIR, `${slugify(text)}.m4a`);
const texts = [...new Map([...PHRASES, ...listedNames(), ...plainNames()].map((text) => [slugify(text), text])).values()];
const queue = texts.filter((text) => force || !existsSync(targetOf(text))).slice(0, limit);
let made = 0;
let characters = 0;

async function worker() {
  while (queue.length) {
    const text = queue.shift();
    const { audio, cost } = await speak(text);
    saveClip(audio, targetOf(text));
    made++;
    characters += cost;
    if (made % 50 === 0) console.log(`${made} Clips Recorded`);
  }
}

console.log(`${texts.length} Names and Phrases, Recording ${queue.length}`);
await Promise.all(Array.from({ length: PARALLEL }, worker));
console.log(`Done: ${made} New Clips, ${characters} Characters`);
