import { BASE_PATH } from "./base-path";

export const voiceSlug = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

// Best-Sounding Built-In Voices First; Only Used If A Recorded Clip Is Missing or Fails To Play
const PREFERRED_VOICES = [/Ava.*(Premium|Enhanced)/i, /Samantha.*Enhanced/i, /Google US English/i, /Natural/i, /Aria|Jenny|Ava|Samantha/i];

let player: HTMLAudioElement | null = null;
let playToken = 0;

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = speechSynthesis.getVoices().filter((voice) => voice.lang.replace("_", "-").startsWith("en-US"));
  for (const pattern of PREFERRED_VOICES) {
    const match = voices.find((voice) => pattern.test(voice.name));
    if (match) return match;
  }
  return voices[0];
}

function speakWithBrowser(text: string) {
  try {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.92;
    const voice = pickVoice();
    if (voice) utterance.voice = voice;
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  } catch {
    // Some Browsers Have No Speech Voice At All; Then The Button Stays Quiet
  }
}

function playClip(audio: HTMLAudioElement, slug: string) {
  return new Promise<void>((resolve, reject) => {
    audio.onended = () => resolve();
    audio.onerror = () => reject(new Error(`Clip Failed: ${slug}`));
    audio.src = `${BASE_PATH}/voice/${slug}.m4a`;
    audio.play().catch(reject);
  });
}

// One Shared Audio Element, So iOS Keeps Allowing Playback After The First Tap
export async function sayClips(texts: string[]) {
  const token = ++playToken;
  player ??= new Audio();
  player.pause();
  try {
    speechSynthesis.cancel();
  } catch {
    // No Speech Engine To Cancel
  }
  let played = 0;
  try {
    for (const text of texts) {
      if (token !== playToken) return;
      await playClip(player, voiceSlug(text));
      played++;
    }
  } catch {
    // Only Speak What The Clips Did Not Already Say, So No Phrase Is Heard Twice
    if (token === playToken) speakWithBrowser(texts.slice(played).join(" "));
  }
}
