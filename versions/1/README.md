# CyberSentry - Version 1

**Cyber deception platform by Team Void led by manoj**

CyberSentry with threat intelligence, host proxies, local AI analysis, and the globe view.

## Changes from base version 0

- Added the host TCP proxy and real-IP registration endpoint.
- Added VirusTotal IP, URL, and domain enrichment.
- Replaced the base chat flow with Ollama chat and threat analysis.
- Added the globe view, region panel, and session-disconnection notifications.
- Changed Cowrie host ports from 26022-26024 to 12222-12224, with proxy entry ports 2222-2224.
- Moved on from the model adapter assets bundled with the base version.

## Structure

```text
1/
|-- frontend/
|-- backend/
|-- cowrie/
|-- docs/
|-- docker-compose.yml
|-- .env.example
`-- README.md
```

## Run

From this version directory:

```powershell
Copy-Item .env.example .env
docker compose up --build -d
```

Start the TCP proxy in another terminal:

```powershell
node backend/src/proxies/tcpProxy.js
```

For VirusTotal enrichment, set `VIRUSTOTAL_API_KEY` in `.env` before starting Compose, then run the helper in a separate terminal:

```powershell
node backend/src/proxies/vtProxy.js
```

Open **http://localhost:8080**. The backend is on **http://localhost:3001**.

## Honeypots

```powershell
ssh -p 2222 admin@localhost
```

SSH ports: **2222, 2223, 2224**. The lab credentials are `admin` / `password123` or `root` / `password123`.

The TCP helper forwards to Cowrie on ports 12222-12224. Optional AI features use Ollama on the host with the `mistral` model.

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

The frontend reads settings from this version's root `.env`. For a host-run backend, use the local `cowrie/log1/cowrie.json,cowrie/log2/cowrie.json,cowrie/log3/cowrie.json` paths in `COWRIE_LOG_PATHS`.

## Stop

Stop the helpers with Ctrl+C, then run:

```powershell
docker compose down
```

[All versions](../../README.md) | [Architecture](../../docs/ARCHITECTURE.md)
