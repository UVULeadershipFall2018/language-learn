import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PollyClient, SynthesizeSpeechCommand, type Engine, type VoiceId } from '@aws-sdk/client-polly';

export interface Voice {
  id: string;
  label: string;
  gender: 'female' | 'male';
  engine: 'generative' | 'neural';
}

/** Brazilian Portuguese Polly voices offered in the parent area. */
export const VOICES: Voice[] = [
  { id: 'Camila', label: 'Camila', gender: 'female', engine: 'generative' },
  { id: 'Carolina', label: 'Carolina', gender: 'female', engine: 'generative' },
  { id: 'Leo', label: 'Leo', gender: 'male', engine: 'generative' },
  { id: 'Vitoria', label: 'Vitória', gender: 'female', engine: 'neural' },
  { id: 'Thiago', label: 'Thiago', gender: 'male', engine: 'neural' },
];
/** Special setting value: use the device's built-in voice instead of Polly. */
export const DEVICE_VOICE = 'device';

export const findVoice = (id: string | undefined) => VOICES.find((v) => v.id === id);

/** Turns SSML into MP3 bytes. Injected so tests don't call AWS. */
export type Synthesizer = (ssml: string, voice: Voice) => Promise<Buffer>;

export const MAX_TTS_CHARS = 300;
/** Letters (incl. Portuguese accents), digits, spaces and light punctuation. "|" marks a pause. */
const ALLOWED = /^[\p{L}\p{N} .,!?;:'"\-|()]+$/u;

export function normalizeTtsText(raw: string): string | null {
  const text = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!text || text.length > MAX_TTS_CHARS || !ALLOWED.test(text)) return null;
  return text;
}

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** Builds SSML: parts separated by "|" get a short pause; slow mode is for sounding words out. */
export function buildSsml(text: string, slow: boolean): string {
  const parts = text
    .split('|')
    .map((p) => p.trim())
    .filter(Boolean)
    .map(escapeXml);
  return `<speak><prosody rate="${slow ? '70%' : '90%'}">${parts.join('<break time="450ms"/>')}</prosody></speak>`;
}

export function pollySynthesizer(opts: { region?: string }): Synthesizer {
  const client = new PollyClient({ region: opts.region });
  return async (ssml, voice) => {
    const out = await client.send(
      new SynthesizeSpeechCommand({
        Text: ssml,
        TextType: 'ssml',
        OutputFormat: 'mp3',
        SampleRate: '24000',
        VoiceId: voice.id as VoiceId,
        Engine: voice.engine as Engine,
      }),
    );
    if (!out.AudioStream) throw new Error('Polly returned no audio');
    return Buffer.from(await out.AudioStream.transformToByteArray());
  };
}

/** Disk cache in front of a synthesizer: each unique phrase is synthesized (and paid for) once. */
export function cachedTts(dir: string | null, synth: Synthesizer) {
  const inFlight = new Map<string, Promise<Buffer>>();
  const memory = new Map<string, Buffer>();

  return async (ssml: string, voice: Voice): Promise<{ audio: Buffer; etag: string }> => {
    const key = createHash('sha256').update(`polly:${voice.id}:${voice.engine}\n${ssml}`).digest('hex');
    const etag = `"${key.slice(0, 32)}"`;
    const hit = memory.get(key);
    if (hit) return { audio: hit, etag };
    const file = dir ? join(dir, `${key}.mp3`) : null;
    if (file) {
      try {
        return { audio: await readFile(file), etag };
      } catch {
        /* cache miss */
      }
    }
    let p = inFlight.get(key);
    if (!p) {
      p = (async () => {
        const audio = await synth(ssml, voice);
        if (file && dir) {
          await mkdir(dir, { recursive: true });
          const tmp = `${file}.${process.pid}.tmp`;
          await writeFile(tmp, audio);
          await rename(tmp, file);
        } else {
          memory.set(key, audio);
        }
        return audio;
      })().finally(() => inFlight.delete(key));
      inFlight.set(key, p);
    }
    return { audio: await p, etag };
  };
}
