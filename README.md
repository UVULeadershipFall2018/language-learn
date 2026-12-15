# Ler e Escrever (working title)

A family web app that teaches two English-speaking girls (ages 5 and 8) to **read and write Brazilian Portuguese**.
It focuses on reading and writing, not conversation.

Kid screens are in Portuguese, and the parent area is in English.

**Voice:** Amazon Polly's natural pt-BR voice (generative *Camila* by default) is served from `/api/tts`, which requires login. Each phrase is synthesized once and cached in `data/tts/`. If Polly isn't configured or fails, the app falls back to the device's built-in voice.

## Activities

| Kid tile | What it does |
|---|---|
| **Letras e Sons** | Alphabet. Each letter gives its name, its sounds as syllables (BA BE BI BO BU), and a picture word with its article (A BOLA) |
| **Escrever** | Trace each letter (uppercase *letra bastão* first, lowercase toggle) and earn 1–3 stars |
| **Sílabas** | Syllable families, then a listening game |
| **Palavras** | Build a word from syllable tiles |
| **Soletrar** | Hear a word, sound it out (🐢 slow mode), and spell it letter by letter |
| **Frases** | Read simple sentences (tap a word to hear it), then rebuild them |
| **O ou A?** | Gender game: pick O/A or UM/UMA, with tricky exceptions (A MOTO, O MAPA, A MÃO) |

Every noun is shown with its article and colour-coded: **blue = masculine (O/UM)** and **red = feminine (A/UMA)**.

The parent area is behind a PIN. Parents can add or edit children there and see each child's progress, including the items that need more practice.

## Stack

- `web/`: React 18 + Vite + TypeScript, with the Andika literacy font
- `server/`: Node 22 + Fastify + SQLite (better-sqlite3) in a single file at `DB_PATH`
- Production: one Docker image (the server also serves the built web app) behind Caddy, which handles automatic HTTPS. It runs on an AWS Lightsail instance in us-west-2.

## Local development

```bash
npm --prefix server install && npm --prefix web install
npm run dev:server   # API on :3000 (DB in server/data/app.db)
npm run dev:web      # UI on :5173, proxies /api to :3000
npm test             # server + web tests
npm run typecheck && npm run build
```

On first visit, the app asks you to create the family password and the parent PIN.

## Deployment

`.github/workflows/deploy.yml` runs on every push to `main`:
1. Typecheck, test and build.
2. Build the Docker image and push it to `ghcr.io/uvuleadershipfall2018/language-learn` (tagged `latest` and the commit SHA).
3. Copy `docker-compose.yml` and `deploy/Caddyfile` to the server over SSH, pull the image, restart, and run a health check.

Required repo secrets (in the `production` environment): `DEPLOY_HOST`, `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`, `APP_DOMAIN`.

The server is prepared by `deploy/server-setup.sh`, which installs Docker and creates `/opt/app`. `/opt/app/.env` lives only on the server; see `.env.example`.
The database is `/opt/app/data/app.db` and is backed up by Lightsail automatic daily snapshots.

**This repo is public:** never commit `.env`, keys or `data/`.
