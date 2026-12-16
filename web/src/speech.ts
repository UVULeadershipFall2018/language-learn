export interface VoiceLike {
  lang: string;
  name: string;
}

const norm = (lang: string) => lang.replace('_', '-').toLowerCase();

/** Prefer pt-BR, then any non-European Portuguese, then pt-PT, else null. */
export function pickVoice<T extends VoiceLike>(voices: readonly T[]): T | null {
  return (
    voices.find((v) => norm(v.lang) === 'pt-br') ??
    voices.find((v) => norm(v.lang).startsWith('pt') && norm(v.lang) !== 'pt-pt') ??
    voices.find((v) => norm(v.lang) === 'pt-pt') ??
    null
  );
}

/** TTS engines spell uppercase strings like "BA" letter by letter, so speak lowercase. */
export function toSpeakable(text: string): string {
  return text.toLocaleLowerCase('pt-BR');
}

/**
 * Respell a syllable spoken in isolation so Polly stresses it as a Portuguese syllable
 * instead of reading it as English letters ("xo" -> "ecks-oh") or a Greek letter ("mu").
 * An accent forces a stressed syllable, but the -ú form would sound wrong so final u stays plain;
 * "mu" needs a doubled vowel to avoid being read as the Greek letter mu.
 */
export function syllableSpeech(s: string): string {
  const t = s.toLocaleLowerCase('pt-BR');
  if (t === 'mu') return 'muu';
  if (/^[aeiou]$/.test(t)) {
    const vowels: Record<string, string> = { a: 'a', e: 'é', i: 'i', o: 'ó', u: 'u' };
    return vowels[t];
  }
  // Onset: QU, a digraph (CH/LH/NH), an R/L cluster (BR, PL...) or one consonant. Measured with Polly:
  // plain "bro"/"fro" sound English, "dra"/"cli"/"gla" get spelled out; the accented forms are clean.
  if (t.length >= 2 && t.length <= 3 && /^(qu|ch|lh|nh|[bcdfgptv][rl]|[a-zç])[aeiou]$/.test(t)) {
    const vowels: Record<string, string> = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'u' };
    return t.slice(0, -1) + vowels[t[t.length - 1]];
  }
  return t;
}

const synth = (): SpeechSynthesis | null =>
  typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;

let cachedVoice: SpeechSynthesisVoice | null = null;

function loadVoice(): SpeechSynthesisVoice | null {
  const s = synth();
  if (!s) return null;
  cachedVoice = pickVoice(s.getVoices());
  return cachedVoice;
}

if (synth()) {
  loadVoice();
  synth()!.addEventListener?.('voiceschanged', loadVoice);
}

export function hasPortugueseVoice(): boolean {
  return !!(cachedVoice ?? loadVoice());
}

// ---- Natural voice (Amazon Polly via /api/tts), with the device voice as fallback ----

export const DEVICE_VOICE = 'device';
let serverTts = false;
let serverVoice = '';
/** Called once auth status is known: whether natural speech is available and which voice the family picked. */
export function configureServerTts(enabled: boolean, voice: string = DEVICE_VOICE) {
  serverTts = enabled && voice !== DEVICE_VOICE;
  serverVoice = voice;
}

/** True when some Portuguese voice (natural server voice or device voice) is available. */
export function voiceAvailable(): boolean {
  return serverTts || hasPortugueseVoice();
}

/** The voice is part of the URL so cached audio never plays in a previously chosen voice. */
export function ttsUrl(parts: string[], slow: boolean, voice = serverVoice): string {
  const text = parts.map(toSpeakable).join(' | ');
  return `/api/tts?text=${encodeURIComponent(text)}${slow ? '&slow=1' : ''}${voice ? `&voice=${encodeURIComponent(voice)}` : ''}`;
}

// One shared element: iOS only allows programmatic playback on an element that was first played from a tap.
let audio: HTMLAudioElement | null = null;
let playId = 0;

function browserSpeak(parts: string[], rate: number) {
  const s = synth();
  if (!s) return;
  s.cancel();
  for (const p of parts) {
    const u = new SpeechSynthesisUtterance(toSpeakable(p));
    u.lang = 'pt-BR';
    const voice = cachedVoice ?? loadVoice();
    if (voice) u.voice = voice;
    u.rate = rate;
    s.speak(u);
  }
}

function play(parts: string[], rate: number, voice?: string) {
  const useServer = voice ? voice !== DEVICE_VOICE : serverTts;
  if (!useServer || typeof Audio === 'undefined') return browserSpeak(parts, rate);
  synth()?.cancel();
  const id = ++playId;
  audio ??= new Audio();
  const el = audio;
  const fallback = () => {
    if (id === playId) browserSpeak(parts, rate);
  };
  el.pause();
  el.onerror = fallback;
  el.src = ttsUrl(parts, rate < 0.75, voice ?? serverVoice);
  el.play().catch((err: unknown) => {
    // AbortError just means a newer sound interrupted this one.
    if (!(err instanceof DOMException && err.name === 'AbortError')) fallback();
  });
}

export function speak(text: string, { rate = 0.8 }: { rate?: number } = {}): void {
  play([text], rate);
}

/** Speak several phrases in sequence, with a short pause between them. */
export function speakSequence(parts: string[], opts?: { rate?: number }): void {
  play(parts, opts?.rate ?? 0.8);
}

export const PREVIEW_PHRASE = ['Olá! Vamos ler juntas?', 'a bola, o gato, a casa'];

/** Play a sample in a specific voice (parent area), without changing the setting. */
export function previewVoice(voice: string): void {
  play(PREVIEW_PHRASE, 0.8, voice);
}

/** Warm the caches so the next tap plays instantly. */
export function preloadSpeech(parts: string[], slow = false): void {
  if (serverTts) fetch(ttsUrl(parts, slow), { credentials: 'include' }).catch(() => {});
}
