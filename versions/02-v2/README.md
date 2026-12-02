# CyberSentry V2

**Team Void**

CyberSentry with live honeypot monitoring, VirusTotal enrichment, Ollama chat, and the interactive globe view.

## Structure

```text
02-v2/
|-- frontend/            # React, TypeScript, Vite, and Nginx
|-- backend/             # Express, Socket.IO, and log monitoring
|-- cowrie/              # Honeypot configuration and log mounts
|-- docs/                # Technical documentation
|-- docker-compose.yml
|-- .env.example
`-- README.md
```

## Run

Configure `.env` using `.env.example`, then run these commands from this directory:

```powershell
docker compose up --build -d
```

Start the TCP helper in a second terminal:

```powershell
node backend/src/proxies/tcpProxy.js
```

For optional VirusTotal enrichment, set `VIRUSTOTAL_API_KEY` in `.env` and start its helper in another terminal:

```powershell
node backend/src/proxies/vtProxy.js
```

Open **http://localhost:8080**. The backend API is available on **http://localhost:3001**.

## Honeypots

Connect over SSH on ports **2222, 2223, and 2224**. The default lab credentials are `admin` / `password123` or `root` / `password123`.

```powershell
ssh -p 2222 admin@localhost
```

Cowrie containers publish 12222-12224. The TCP helper exposes 2222-2224 and reports client IPs to the backend. Ollama is optional; the Docker backend uses the host service on port 11434 with the `mistral` model.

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

The globe displays demonstration regions and simulated activity. Additional technical documents are in [docs/](docs/).

## Stop

Stop the host helpers with Ctrl+C, then run:

```powershell
docker compose down
```

[All versions](../../README.md) | [Architecture](../../docs/ARCHITECTURE.md)
