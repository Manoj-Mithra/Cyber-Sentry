# Cyber-Sentry

**Cyber deception platform by Team Void led by manoj**

CyberSentry brings together Cowrie SSH honeypots, a live monitoring dashboard, threat intelligence, and a local AI assistant.

## Versions

| Version | Directory | Changes from the previous version |
| --- | --- | --- |
| 0 - Base version | [versions/0](versions/0) | Starting point: dashboard, log monitoring, terminal, and model assets. |
| 1 | [versions/1](versions/1) | Adds host proxies, VirusTotal, Ollama, the globe view, and disconnect notifications. |
| 2 | [versions/2](versions/2) | ANITS edition; the runtime code is the same as version 1. |
| 2.5 | [versions/2.5](versions/2.5) | Updates deployment and configuration; removes the globe view and disabled simulation helpers. |
| 3 - Latest | [versions/3](versions/3) | Current working version, based on 2.5, with updated release metadata and documentation. |

Each version README includes its own change notes and setup commands.

## Project structure

```text
Cyber-Sentry/
|-- versions/
|   |-- 0/
|   |-- 1/
|   |-- 2/
|   |-- 2.5/
|   `-- 3/
|-- docs/
|-- scripts/
`-- README.md
```

Every version has its own `frontend/`, `backend/`, `cowrie/`, and Compose configuration. The base model assets are in `versions/0/models/`; the extended technical documents are in `versions/1/docs/`.

## Features

- Three Cowrie SSH honeypots with live connection, login, and command monitoring.
- Network topology, terminal activity, and security alerts.
- VirusTotal IP, URL, and domain enrichment in versions 1, 2, 2.5, and 3.
- Ollama chat and threat analysis in versions 1, 2, 2.5, and 3.
- Interactive globe view in versions 1 and 2.

## Quick start

Requirements: Docker with Compose v2 and Node.js for the host helpers.

Start the latest version from the repository root:

```powershell
Set-Location versions/3
Copy-Item .env.example .env
docker compose up --build -d
```

From the same version directory, start the TCP proxy in another terminal:

```powershell
node backend/src/proxies/tcpProxy.js
```

For VirusTotal enrichment, set `VIRUSTOTAL_API_KEY` in `.env` before starting Compose. Then start its helper in a separate terminal:

```powershell
node backend/src/proxies/vtProxy.js
```

Open **http://localhost:8080**. The backend runs on port **3001**.

Optional AI features use Ollama on the host. Provision the model with `ollama pull mistral` and keep Ollama running.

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

Run one version at a time because container names and ports overlap. Version 0 uses SSH ports 26022-26024.

Stop the helpers with Ctrl+C, then run `docker compose down`.

## Development

From any version directory:

```powershell
npm --prefix frontend ci
npm --prefix backend ci
```

Run `npm --prefix frontend run dev` and `npm --prefix backend run dev` in separate terminals.

## Documentation

- [Architecture and configuration](docs/ARCHITECTURE.md)
- [Version history](docs/HISTORY.md)
- [Version 1 project overview](versions/1/docs/PROJECT_OVERVIEW.md)
- [Version 1 technical documentation](versions/1/docs/TECHNICAL_DEEP_DIVE.md)

All earlier repository commits remain available in Git history.
