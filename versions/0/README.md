# CyberSentry - Base version

**Cyber deception platform by Team Void led by manoj**

My starting point for CyberSentry: the dashboard, Cowrie log monitoring, SSH terminal, and model adapter assets.

## Starting point

- This is the base version, so there is no earlier version to compare.
- Includes three Cowrie honeypots, live alerts, the network view, and the SSH terminal.
- The chat interface uses fallback replies; model assets are kept in models/my_cyber_model/.

## Structure

```text
0/
|-- frontend/
|-- backend/
|-- cowrie/
|-- models/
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

Open **http://localhost:8080**. The backend is on **http://localhost:3001**.

## Honeypots

```powershell
ssh -p 26022 admin@localhost
```

SSH ports: **26022, 26023, 26024**. The lab credentials are `admin` / `password123` or `root` / `password123`.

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
