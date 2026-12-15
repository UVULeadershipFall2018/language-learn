import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PollyClient, SynthesizeSpeechCommand, type Engine, type VoiceId } from '@aws-sdk/client-polly';

/** Turns SSML into MP3 bytes. Injected so tests don't call AWS. */
export type Synthesizer = (ssml: string) => Promise<Buffer>;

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

export function pollySynthesizer(opts: { voice: string; engine: string; region?: string }): Synthesizer {
  const client = new PollyClient({ region: opts.region });
  return async (ssml) => {
    const out = await client.send(
      new SynthesizeSpeechCommand({
        Text: ssml,
        TextType: 'ssml',
        OutputFormat: 'mp3',
        SampleRate: '24000',
        VoiceId: opts.voice as VoiceId,
        Engine: opts.engine as Engine,
      }),
    );
    if (!out.AudioStream) throw new Error('Polly returned no audio');
    return Buffer.from(await out.AudioStream.transformToByteArray());
  };
}

/** Disk cache in front of a synthesizer: each unique phrase is synthesized (and paid for) once. */
export function cachedTts(dir: string | null, voiceKey: string, synth: Synthesizer) {
  const inFlight = new Map<string, Promise<Buffer>>();
  const memory = new Map<string, Buffer>();

  return async (ssml: string): Promise<{ audio: Buffer; etag: string }> => {
    const key = createHash('sha256').update(`${voiceKey}\n${ssml}`).digest('hex');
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
        const audio = await synth(ssml);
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
