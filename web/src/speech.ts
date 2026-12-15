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

export function speak(text: string, { rate = 0.8 }: { rate?: number } = {}): void {
  const s = synth();
  if (!s) return;
  s.cancel();
  const u = new SpeechSynthesisUtterance(toSpeakable(text));
  u.lang = 'pt-BR';
  const voice = cachedVoice ?? loadVoice();
  if (voice) u.voice = voice;
  u.rate = rate;
  s.speak(u);
}

/** Speak several phrases in sequence. */
export function speakSequence(parts: string[], opts?: { rate?: number }): void {
  const s = synth();
  if (!s) return;
  s.cancel();
  for (const p of parts) {
    const u = new SpeechSynthesisUtterance(toSpeakable(p));
    u.lang = 'pt-BR';
    const voice = cachedVoice ?? loadVoice();
    if (voice) u.voice = voice;
    u.rate = opts?.rate ?? 0.8;
    s.speak(u);
  }
}
