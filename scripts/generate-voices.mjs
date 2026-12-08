// Generates One Spoken Clip Per Color Name (Plus The Fixed Phrases) With Gemini TTS Into public/voice/.
// Run: node --env-file=../../.env.local scripts/generate-voices.mjs [--force]  (LIMIT=5 To Try A Few)
// Existing Clips Are Skipped, So A Rate-Limited Run Can Simply Be Started Again.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MODEL = "gemini-3.1-flash-tts-preview";
const VOICE = "Achird";
const STYLE = "Say cheerfully, in a clear American accent:";
const OUT_DIR = new URL("../public/voice/", import.meta.url).pathname;
const COLORS_FILE = new URL("../src/lib/colors.ts", import.meta.url).pathname;
const PHRASES = ["Your Mix Looks Like", "Your Color Is", "It Is Empty. Add A Color!"];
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

async function speak(text) {
  const body = {
    contents: [{ parts: [{ text: `${STYLE} ${text}` }] }],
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

mkdirSync(OUT_DIR, { recursive: true });
const texts = [...PHRASES, ...colorNames()];
let made = 0;
let inputTokens = 0;
let outputTokens = 0;

for (const text of texts) {
  const target = join(OUT_DIR, `${slugify(text)}.m4a`);
  if (existsSync(target) && !force) continue;
  if (made >= limit) break;
  const { pcm, usage } = await speak(text);
  inputTokens += usage?.promptTokenCount ?? 0;
  outputTokens += usage?.candidatesTokenCount ?? 0;
  const wavPath = join(tmpdir(), `voice-${process.pid}.wav`);
  writeFileSync(wavPath, wavFromPcm(trimSilence(pcm)));
  execFileSync("afconvert", ["-f", "m4af", "-d", "aac", "-b", "64000", wavPath, target]);
  rmSync(wavPath);
  made++;
  console.log(`${made}. ${text}`);
}

console.log(`Done: ${made} New Clips of ${texts.length}. Tokens In ${inputTokens}, Out ${outputTokens}`);
