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

let serverTts = false;
/** Called once auth status is known: the server reports whether natural speech is available. */
export function configureServerTts(enabled: boolean) {
  serverTts = enabled;
}

/** True when some Portuguese voice (natural server voice or device voice) is available. */
export function voiceAvailable(): boolean {
  return serverTts || hasPortugueseVoice();
}

export function ttsUrl(parts: string[], slow: boolean): string {
  const text = parts.map(toSpeakable).join(' | ');
  return `/api/tts?text=${encodeURIComponent(text)}${slow ? '&slow=1' : ''}`;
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

function play(parts: string[], rate: number) {
  if (!serverTts || typeof Audio === 'undefined') return browserSpeak(parts, rate);
  synth()?.cancel();
  const id = ++playId;
  audio ??= new Audio();
  const el = audio;
  const fallback = () => {
    if (id === playId) browserSpeak(parts, rate);
  };
  el.pause();
  el.onerror = fallback;
  el.src = ttsUrl(parts, rate < 0.75);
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

/** Warm the caches so the next tap plays instantly. */
export function preloadSpeech(parts: string[], slow = false): void {
  if (serverTts) fetch(ttsUrl(parts, slow), { credentials: 'include' }).catch(() => {});
}
