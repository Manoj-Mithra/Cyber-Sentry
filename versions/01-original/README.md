# CyberSentry Original

**Team Void**

The original CyberSentry dashboard and Cowrie monitoring service, including the model adapter assets.

## Structure

```text
01-original/
|-- frontend/            # React, TypeScript, Vite, and Nginx
|-- backend/             # Express, Socket.IO, and log monitoring
|-- cowrie/              # Honeypot configuration and log mounts
|-- models/              # Model adapter and tokenizer files
|-- docker-compose.yml
|-- .env.example
`-- README.md
```

## Run

Configure `.env` using `.env.example`, then run these commands from this directory:

```powershell
docker compose up --build -d
```

Open **http://localhost:8080**. The backend API is available on **http://localhost:3001**.

## Honeypots

Connect over SSH on ports **26022, 26023, and 26024**. The default lab credentials are `admin` / `password123` or `root` / `password123`.

```powershell
ssh -p 26022 admin@localhost
```

## Development

```powershell
npm --prefix frontend ci
npm --prefix backend ci
```

Run these in separate terminals:

```powershell
npm --prefix frontend run dev
npm --prefix backend run dev
```

The frontend reads environment settings from this version's root `.env`. For a host-run backend, configure `COWRIE_LOG_PATHS` to point at `cowrie/log1/cowrie.json,cowrie/log2/cowrie.json,cowrie/log3/cowrie.json`.

The chat interface uses fallback replies in this version. Model adapter files are stored in `models/my_cyber_model/`.

## Stop

Stop the host helpers with Ctrl+C, then run:

```powershell
docker compose down
```

[All versions](../../README.md) | [Architecture](../../docs/ARCHITECTURE.md)
