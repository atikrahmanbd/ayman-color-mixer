// Generates One Spoken Clip Per Color Name (Plus The Fixed Phrases) With Gemini TTS Into public/voice/.
// Run: node --env-file=../../.env.local scripts/generate-voices.mjs [--force]  (LIMIT=2 Records Two Batches)
// Names Are Read In Batches and Cut Apart At The Pauses, So Every Clip Shares One Steady Voice.
// Existing Clips Are Skipped, So A Rate-Limited Run Can Simply Be Started Again.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MODEL = "gemini-3.1-flash-tts-preview";
const VOICE = "Ursa";
const STYLE =
  "Read this list in a warm, friendly American voice for a young child. Keep the same pitch, energy and pace for every line, and pause for one full second after each line:";
const OUT_DIR = process.env.VOICE_DIR ?? new URL("../public/voice/", import.meta.url).pathname;
const BATCH_SIZE = Number(process.env.BATCH_SIZE ?? 8);
const FRAME = 240;
const MIN_GAP_FRAMES = 22;
const COLORS_FILE = new URL("../src/lib/colors.ts", import.meta.url).pathname;
// Plain Names Like "Dark Soft Pink-Red" That Mixes Get When No Listed Name Fits; npm run check:mixes -- --plain-names=scripts/plain-names.json Refreshes It
const PLAIN_NAMES_FILE = new URL("./plain-names.json", import.meta.url).pathname;
// Phrases Are Recorded One Per Request: Some Voices Pause Mid-Phrase, Which Would Split Them At The Wrong Place
const SOLO_PHRASES = ["Your Mix Looks Like", "Your Color Is", "It Is Empty. Add A Color!"];
const SAMPLE_RATE = 24000;

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("GEMINI_API_KEY Is Not Set");
  process.exit(1);
}

const force = process.argv.includes("--force");
const limit = Number(process.env.LIMIT ?? Infinity);
const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function colorNames() {
  const source = readFileSync(COLORS_FILE, "utf8");
  return [...new Set([...source.matchAll(/([A-Z][A-Za-z ]+):[0-9a-f]{6}/g)].map((match) => match[1].trim()))];
}

function plainNames() {
  return existsSync(PLAIN_NAMES_FILE) ? JSON.parse(readFileSync(PLAIN_NAMES_FILE, "utf8")) : [];
}

function wavFromPcm(pcm) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

// Cuts Quiet Lead-In and Tail So Two Clips Played Back To Back Sound Like One Sentence
function trimSilence(pcm, threshold = 500, padSamples = SAMPLE_RATE * 0.06) {
  const samples = pcm.length / 2;
  const loud = (i) => Math.abs(pcm.readInt16LE(i * 2)) > threshold;
  let start = 0;
  while (start < samples && !loud(start)) start++;
  let end = samples - 1;
  while (end > start && !loud(end)) end--;
  const from = Math.max(0, start - padSamples) | 0;
  const to = Math.min(samples, end + padSamples) | 0;
  return pcm.subarray(from * 2, to * 2);
}

function frameIsVoiced(pcm, frame) {
  let sum = 0;
  for (let i = frame * FRAME; i < (frame + 1) * FRAME; i++) sum += pcm.readInt16LE(i * 2) ** 2;
  return Math.sqrt(sum / FRAME) > 400;
}

// Splits One Recording of N Lines At Its N - 1 Longest Pauses; Returns Null When The Pauses Do Not Line Up
function splitAtPauses(pcm, count) {
  if (count === 1) return [pcm];
  const frames = Math.floor(pcm.length / 2 / FRAME);
  const gaps = [];
  let silentStart = -1;
  let seenVoice = false;
  for (let f = 0; f < frames; f++) {
    const voiced = frameIsVoiced(pcm, f);
    if (!voiced && silentStart < 0) silentStart = f;
    if (voiced) {
      if (seenVoice && silentStart >= 0 && f - silentStart >= MIN_GAP_FRAMES) gaps.push({ start: silentStart, end: f });
      silentStart = -1;
      seenVoice = true;
    }
  }
  if (gaps.length < count - 1) return null;
  const cuts = gaps
    .sort((a, b) => b.end - b.start - (a.end - a.start))
    .slice(0, count - 1)
    .map((gap) => Math.round((gap.start + gap.end) / 2) * FRAME * 2)
    .sort((a, b) => a - b);
  const bounds = [0, ...cuts, pcm.length];
  return bounds.slice(0, -1).map((from, i) => pcm.subarray(from, bounds[i + 1]));
}

// A Line Has No Pause Longer Than This Inside It; Anything Past One Is A Stray Word or Breath To Drop
const STRAY_GAP_FRAMES = 60;

function keepMainCluster(pcm) {
  const frames = Math.floor(pcm.length / 2 / FRAME);
  const clusters = [];
  let current = null;
  let silence = 0;
  for (let f = 0; f < frames; f++) {
    if (frameIsVoiced(pcm, f)) {
      if (!current || silence >= STRAY_GAP_FRAMES) clusters.push((current = { start: f, end: f }));
      current.end = f;
      silence = 0;
    } else silence++;
  }
  if (clusters.length < 2) return pcm;
  const main = clusters.reduce((best, cluster) => (cluster.end - cluster.start > best.end - best.start ? cluster : best));
  return pcm.subarray(main.start * FRAME * 2, (main.end + 1) * FRAME * 2);
}

async function speak(text) {
  const body = {
    contents: [{ parts: [{ text: `${STYLE}\n${text}` }] }],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } },
    },
  };
  for (let attempt = 1; attempt <= 6; attempt++) {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) {
      const data = await response.json();
      const part = data.candidates?.[0]?.content?.parts?.find((entry) => entry.inlineData);
      if (part) return { pcm: Buffer.from(part.inlineData.data, "base64"), usage: data.usageMetadata };
    }
    const wait = response.status === 429 ? 20000 * attempt : 3000 * attempt;
    console.warn(`Retry ${attempt} For "${text}" After HTTP ${response.status}`);
    await sleep(wait);
  }
  throw new Error(`Gave Up on "${text}"`);
}

function saveClip(pcm, target, isSentence) {
  const wavPath = join(tmpdir(), `voice-${process.pid}.wav`);
  writeFileSync(wavPath, wavFromPcm(trimSilence(isSentence ? pcm : keepMainCluster(pcm))));
  execFileSync("afconvert", ["-f", "m4af", "-d", "aac", "-b", "64000", wavPath, target]);
  rmSync(wavPath);
}

const chunk = (items, size) => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size));

mkdirSync(OUT_DIR, { recursive: true });
const targetOf = (text) => join(OUT_DIR, `${slugify(text)}.m4a`);
const pending = (texts) => texts.filter((text) => force || !existsSync(targetOf(text)));
const batches = [
  ...pending(SOLO_PHRASES).map((text) => [text]),
  ...chunk(pending([...new Set([...colorNames(), ...plainNames()])]), BATCH_SIZE),
].slice(0, limit);
let made = 0;
let inputTokens = 0;
let outputTokens = 0;

async function recordBatch(batch) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const { pcm, usage } = await speak(batch.map((text) => `${text}.`).join("\n"));
    inputTokens += usage?.promptTokenCount ?? 0;
    outputTokens += usage?.candidatesTokenCount ?? 0;
    const pieces = splitAtPauses(pcm, batch.length);
    if (pieces) return pieces;
    console.warn(`Pauses Did Not Line Up For [${batch.join(", ")}], Attempt ${attempt}`);
  }
  return null;
}

for (const batch of batches) {
  const pieces = (await recordBatch(batch)) ?? (await Promise.all(batch.map(async (text) => (await speak(`${text}.`)).pcm)));
  // A Clip Recorded On Its Own Has Nothing To Split Off, So Its Inner Pauses Stay In
  batch.forEach((text, i) => saveClip(pieces[i], targetOf(text), batch.length === 1 || SOLO_PHRASES.includes(text)));
  made += batch.length;
  console.log(`${made}. ${batch.join(", ")}`);
}

console.log(`Done: ${made} New Clips In ${batches.length} Batches. Tokens In ${inputTokens}, Out ${outputTokens}`);
