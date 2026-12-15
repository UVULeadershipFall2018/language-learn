import { buildApp } from './app.js';

const port = Number(process.env.PORT ?? 3000);
const app = await buildApp({
  dbPath: process.env.DB_PATH ?? './data/app.db',
  webDist: process.env.WEB_DIST,
  production: process.env.NODE_ENV === 'production',
  logger: true,
});
await app.listen({ port, host: '0.0.0.0' });
