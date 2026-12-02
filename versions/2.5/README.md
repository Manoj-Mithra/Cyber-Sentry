# CyberSentry - Version 2.5

**Cyber deception platform by Team Void led by manoj**

CyberSentry focused on the live dashboard, honeypots, host proxies, VirusTotal, and Ollama.

## Changes from version 2

- Removed the globe components and their react-globe.gl and Three.js dependencies.
- Removed the disabled simulation helper files.
- Updated Cowrie hostnames and the environment configuration template.
- Changed Compose from loopback-only bindings to host-published dashboard, API, and Cowrie ports.
- The explicit session-closed notifications from version 2 are not included in this release.

## Structure

```text
2.5/
|-- frontend/
|-- backend/
|-- cowrie/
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
