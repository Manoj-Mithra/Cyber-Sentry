# Cyber-Sentry

CyberSentry is a cyber deception lab by **Team Void**: Cowrie SSH honeypots, a React dashboard, and a Node.js service that turns honeypot logs into live alerts and network visualizations.

This is the main repository for the original project, V2, V2.5, and the ANITS variant. Their histories are joined by merge commits; every original commit keeps its original ID, author, timestamp, message, and parents.

## Versions

| Version | Location | Source snapshot | What distinguishes it |
| --- | --- | --- | --- |
| Original | [versions/01-original](versions/01-original) | Cyber-Sentry, September 30, 2025 | Initial dashboard and Cowrie monitor; archived model assets; Gemini-related code currently uses a canned chat fallback. |
| V2 | [versions/02-v2](versions/02-v2) | Cyber-Sentry-v2, January 7, 2026 | Host TCP and VirusTotal helpers, Ollama chat, a globe demonstration, and expanded technical documentation. |
| V2.5 | [versions/03-v2.5](versions/03-v2.5) | Cyber-Sentry-V2.5, May 23, 2026 | Separate frontend/backend folders and relocated proxy scripts. This branch does not include V2's globe components. |
| ANITS variant | [variants/anits](variants/anits) | Cyber-Sentry-ANITS, January 6, 2026 | V2's immediate predecessor. V2 adds documentation to this exact code snapshot. |

The numbered directories follow the version names. ANITS is kept separately as a variant, rather than treated as a release after V2.5. These are source snapshots, not four applications intended to run together. Their fixed container names and ports overlap.

## Repository layout

```text
Cyber-Sentry/
├── README.md
├── docs/
│   ├── HISTORY.md                  # Source refs, merge method, and verification
│   ├── REPOSITORY_REVIEW.md        # Code review and implementation limits
│   └── history-manifest.json       # Original commits and snapshot tree hashes
├── scripts/
│   └── Verify-Preservation.ps1
├── versions/
│   ├── 01-original/               # Original CYBERSENTRY.V2 directory
│   ├── 02-v2/
│   └── 03-v2.5/
└── variants/
    └── anits/
```

The imported READMEs remain with their versions as historical documents. This root README and the [repository review](docs/REPOSITORY_REVIEW.md) describe the consolidated layout and correct discrepancies found in those documents.

## Run V2.5

V2.5 is the most recent repository layout. The commands below match its committed Compose file and script paths; a full build and deployment were **not executed during consolidation**.

Requirements: Docker with Compose v2, plus Node.js on the host for the helper scripts. The committed backend lockfile supports Node.js 20, 22, 23, and 24; Node.js 22.x is suitable for host development. The committed Dockerfiles use `node:20-alpine`.

From the repository root, in PowerShell:

```powershell
Set-Location versions/03-v2.5
Copy-Item .env.example .env
# Set your own VIRUSTOTAL_API_KEY in .env if using threat enrichment.
docker compose up --build -d
```

In another terminal, from the same version directory, start the TCP helper:

```powershell
node backend/src/proxies/tcpProxy.js
```

For optional VirusTotal enrichment, start its helper in a third terminal:

```powershell
node backend/src/proxies/vtProxy.js
```

Both helpers use Node.js built-in modules. The VirusTotal helper reads this version's `.env`; Compose separately passes `VIRUSTOTAL_API_KEY` to the backend. The backend expects the helper at `http://host.docker.internal:3002`.

Open **http://localhost:8080**. Check the backend with:

```powershell
Invoke-RestMethod http://localhost:3001/api/health
```

For an authorized local lab test:

```powershell
ssh -p 2222 admin@localhost
```

The committed Cowrie user database accepts `admin` and `root` with the lab password `password123`. Generate new SSH activity after startup: the monitor normally starts at the end of existing log files.

To stop, press Ctrl+C in the helper terminals and run `docker compose down` from the same version directory.

### Ports and optional services

| Port | Role in V2.5 |
| --- | --- |
| 8080 | Nginx-served dashboard |
| 3001 | Express API and Socket.IO |
| 2222–2224 | Host TCP helpers, forwarding to the three Cowrie instances |
| 12222–12224 | Docker-published Cowrie SSH ports; V2.5 binds these on all interfaces |
| 3002 | Optional host VirusTotal helper |
| 11434 | Optional host Ollama service |

Ollama chat uses `http://host.docker.internal:11434` and model `mistral` in the committed Compose configuration. Start Ollama on the host and provision that model separately. Chat returns an offline message if Ollama cannot be reached.

Compose sets several backend environment variables explicitly. Adding a variable to `.env` does not automatically pass it to the backend container; update the backend's Compose `environment` section when changing values such as `OLLAMA_MODEL` or `SSH_AUTO_CONNECT`.

For V2 or ANITS, run from that version's directory instead. Their helpers are `backend/src/tcpProxy.js` and `backend/src/vtProxy.js`, and their frontend package is in the version root. See the [version-specific notes](docs/REPOSITORY_REVIEW.md#version-specific-setup).

## What the implementation supports

- Three Cowrie instances write JSON logs. Chokidar monitors new log data, and Express/Socket.IO delivers alerts, terminal activity, threat information, and graph events to the dashboard.
- V2, ANITS, and V2.5 use a host TCP helper to report client addresses and a separate host helper for VirusTotal IP, URL, and domain lookups. Optional Ollama requests provide chat and threat commentary.
- Containment labels and graph effects are application events. Actual Windows Firewall rules require a backend running on Windows, sufficient privileges, and `ENABLE_ACTIVE_BLOCK=true`. The Linux Docker backend does not apply Windows host firewall rules.
- V2 and ANITS have a globe demonstration with fixed regions and randomly updated honeypot statuses. It is not live geographic attribution or cloud-account integration.
- Some simulation controls and report text are retained UI scaffolding. The live-mode backend does not implement the client's `/api/simulation/start` endpoint, and report text is not proof that real infrastructure is protected.

See [REPOSITORY_REVIEW.md](docs/REPOSITORY_REVIEW.md) for storage, networking, configuration, and deployment limitations.

## History and verification

The source repositories contain **15 unique original commits** across two independent histories. ANITS is already an ancestor of V2; V2.5's `structure-change` branch is already an ancestor of its signed merge commit. All are ancestors of the consolidation branch.

Original branch tips are also available under `preserved/<source-repository>/<branch>`. There were no source tags at the inventory date. No source repository is deleted or archived by this consolidation.

Run the read-only preservation check from the repository root:

```powershell
powershell -NoProfile -File scripts/Verify-Preservation.ps1
```

If local PowerShell policy blocks this reviewed script, the per-process form is `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/Verify-Preservation.ps1`; it does not change the machine's execution policy.

It checks Git object integrity, every original commit's reachability, the preserved branch tips, the merge parents, and exact snapshot tree hashes. New ordinary commits can change the current code without changing the imported commits; [HISTORY.md](docs/HISTORY.md) explains how to maintain that guarantee.

## Credentials and project status

Historical snapshots contain committed API credentials. The repository owner confirmed during consolidation that those keys are revoked and requested that the historical files remain intact. Do not reuse them. Use your own credentials in local environment files and keep new secrets out of Git. Full commit preservation also preserves historical credential text.

This code is an authorized research and education lab. The API has no application authentication, several services are published on host ports, and containment is best-effort application logic. Review the implementation before deploying beyond a controlled lab.

The backend package declares `ISC`, but the imported repositories do not contain a standalone project license file. That package field alone is not a verified license for every frontend, document, model, or other asset. Original authorship and notices are retained.
