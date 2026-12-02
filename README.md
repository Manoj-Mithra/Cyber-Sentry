# Cyber-Sentry

**Cyber deception platform by Team Void.**

CyberSentry combines Cowrie SSH honeypots, a live monitoring dashboard, threat intelligence, and an AI assistant in one workspace.

## Features

- Three Cowrie SSH honeypots with live connection, login, and command monitoring.
- Interactive network topology, terminal activity, and security alerts.
- VirusTotal IP, URL, and domain enrichment in V2, ANITS, and V2.5.
- Ollama-powered chat and threat analysis in V2, ANITS, and V2.5.
- Interactive globe view in V2 and ANITS.

## Versions

| Version | Directory | Overview |
| --- | --- | --- |
| Original | [01-original](versions/01-original) | Original dashboard, honeypot monitoring, and model assets. |
| V2 | [02-v2](versions/02-v2) | Threat intelligence, host proxies, Ollama integration, and globe view. |
| V2 ANITS | [02-v2-anits](versions/02-v2-anits) | ANITS edition of V2. |
| V2.5 | [03-v2.5](versions/03-v2.5) | Latest release layout with separate frontend and backend services. |

## Project structure

```text
Cyber-Sentry/
|-- versions/
|   |-- 01-original/
|   |-- 02-v2/
|   |-- 02-v2-anits/
|   `-- 03-v2.5/
|-- docs/
|   |-- ARCHITECTURE.md
|   `-- HISTORY.md
|-- scripts/
|   `-- Verify-Preservation.ps1
`-- README.md
```

Each version contains its own frontend, backend, Cowrie configuration, Docker Compose file, and README. Model assets live under `01-original/models/`; additional V2 documentation lives under `02-v2/docs/`.

## Quick start

Requirements: Docker with Compose v2 and Node.js for the host proxy scripts.

Start V2.5 from the repository root:

```powershell
Set-Location versions/03-v2.5
Copy-Item .env.example .env
docker compose up --build -d
```

From the same version directory, start the TCP proxy in another terminal:

```powershell
node backend/src/proxies/tcpProxy.js
```

For VirusTotal enrichment, set `VIRUSTOTAL_API_KEY` in `.env` and start its proxy in a separate terminal:

```powershell
node backend/src/proxies/vtProxy.js
```

Open **http://localhost:8080**. The backend runs on port **3001**.

Optional AI features use Ollama on the host, with the `mistral` model:

```powershell
ollama pull mistral
```

Keep Ollama running while using the AI assistant.

## Test the honeypots

```powershell
ssh -p 2222 admin@localhost
ssh -p 2223 admin@localhost
ssh -p 2224 admin@localhost
```

The default lab password is `password123`. New connections and commands appear in the dashboard.

| Port | Service |
| --- | --- |
| 8080 | Dashboard |
| 3001 | Backend API and Socket.IO |
| 2222-2224 | Host TCP proxies |
| 12222-12224 | Cowrie containers |
| 3002 | VirusTotal proxy |
| 11434 | Ollama |

Run one version at a time; the versions share container names and ports. The original release uses different SSH ports, listed in its README.

Stop the proxy terminals with Ctrl+C, then stop the containers:

```powershell
docker compose down
```

## Development

From any version directory, install the frontend and backend dependencies:

```powershell
npm --prefix frontend ci
npm --prefix backend ci
```

Run `npm --prefix frontend run dev` and `npm --prefix backend run dev` in separate terminals. Start Cowrie with Docker and configure the version's `.env` for local development.

## Documentation

- [Architecture and configuration](docs/ARCHITECTURE.md)
- [Version history](docs/HISTORY.md)
- [V2 project overview](versions/02-v2/docs/PROJECT_OVERVIEW.md)
- [V2 technical documentation](versions/02-v2/docs/TECHNICAL_DEEP_DIVE.md)

All original repository commits remain available in Git history.
