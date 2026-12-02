# Architecture

Each version runs independently with the same directory layout:

| Directory | Purpose |
| --- | --- |
| `frontend/` | React dashboard, Vite configuration, frontend dependencies, Dockerfile, and Nginx configuration. |
| `backend/` | Express API, Socket.IO server, Cowrie log monitor, SSH bridge, and backend dependencies. |
| `backend/src/proxies/` | Host TCP and VirusTotal helpers in Versions 1, 2, 2.5, and 3. |
| `cowrie/` | Honeypot configuration, user database, and mounted log directories. |
| `models/` | Model adapter and tokenizer assets in base version 0. |
| `docs/` | Additional technical documentation in version 1. |

## Event flow

1. An SSH client connects to a Cowrie honeypot.
2. Cowrie writes connection, login, and command events to its JSON log.
3. The backend watches new log data and emits Socket.IO events.
4. The frontend updates its terminal, alert feed, threat intelligence panel, and network graph.
5. Later versions can enrich IPs, URLs, and domains through VirusTotal and request analysis from Ollama.

The backend stores decoy configuration in `backend/database.json`. Dashboard state is managed with Zustand.

## Host helpers

Versions 1, 2, 2.5, and 3 use the same helper paths:

```powershell
node backend/src/proxies/tcpProxy.js
node backend/src/proxies/vtProxy.js
```

The TCP helper listens on ports 2222-2224, forwards connections to Cowrie on 12222-12224, and registers client IPs with `POST /api/real-ip`. The VirusTotal helper listens on port 3002 and reads `VIRUSTOTAL_API_KEY` from the version's root `.env`.

## Configuration

Keep environment settings in the selected version's root `.env`. Both the frontend development server and backend load settings from that version directory.

| Setting | Purpose |
| --- | --- |
| `PORT` | Backend port; defaults to 3001. |
| `CORS_ORIGIN` | Allowed frontend origin. |
| `COWRIE_LOG_PATHS` | Comma-separated log files to monitor. |
| `SSH_AUTO_CONNECT` | Enable or disable the backend's startup SSH connection. |
| `DECOY_HOST`, `DECOY_PORT` | SSH target used by the terminal bridge. |
| `VIRUSTOTAL_API_KEY` | VirusTotal enrichment credential in later versions. |
| `VT_PROXY_URL` | VirusTotal helper address used by the backend. |
| `OLLAMA_URL`, `OLLAMA_MODEL` | Ollama endpoint and model in later versions. |

Compose defines the backend container's environment explicitly. Add or update an entry in its `environment` section when changing a container setting; the root `.env` supplies values that Compose references.

For local development, use log paths relative to the version root:

```dotenv
COWRIE_LOG_PATHS=cowrie/log1/cowrie.json,cowrie/log2/cowrie.json,cowrie/log3/cowrie.json
```

For a host-run backend, set `VT_PROXY_URL=http://localhost:3002` and `OLLAMA_URL=http://localhost:11434`. Docker uses `host.docker.internal` to reach these host services. Configure the SSH bridge's host and port for the selected deployment.

## Version differences

- **Version 0:** Cowrie uses host ports 26022-26024. The chat endpoint returns fallback replies, and model adapter assets are included separately.
- **Versions 1 and 2:** Cowrie uses 12222-12224 behind the host TCP helper. The globe view uses fixed example regions and simulated activity.
- **Versions 2.5 and 3:** Uses the same monitoring, helper, and AI service flow, without the V2 globe view.

Windows Firewall blocking requires the backend to run on Windows with `ENABLE_ACTIVE_BLOCK=true`. A Linux backend container emits dashboard containment events but cannot apply Windows host firewall rules.
