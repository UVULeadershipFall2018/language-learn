import { dirname, join } from 'node:path';
import { buildApp } from './app.js';
import { pollySynthesizer } from './tts.js';

const port = Number(process.env.PORT ?? 3000);
const dbPath = process.env.DB_PATH ?? './data/app.db';

// Amazon Polly is enabled when TTS_PROVIDER=polly and AWS credentials are in the environment.
// POLLY_VOICE is the default until a parent picks a voice in the app.
const tts =
  process.env.TTS_PROVIDER === 'polly'
    ? {
        synth: pollySynthesizer({ region: process.env.AWS_REGION ?? 'us-west-2' }),
        defaultVoice: process.env.POLLY_VOICE ?? 'Camila',
        cacheDir: dbPath === ':memory:' ? null : join(dirname(dbPath), 'tts'),
      }
    : undefined;

const app = await buildApp({
  dbPath,
  webDist: process.env.WEB_DIST,
  production: process.env.NODE_ENV === 'production',
  logger: true,
  tts,
});
await app.listen({ port, host: '0.0.0.0' });
