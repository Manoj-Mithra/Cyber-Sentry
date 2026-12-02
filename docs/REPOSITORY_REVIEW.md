# Repository review

This review describes the four source snapshots recorded in [history-manifest.json](history-manifest.json). The consolidation groups them without changing their source files. Original documentation may describe intended behavior that is not fully implemented.

## Relationships and differences

| Repository | Original commits reachable from main | Relationship |
| --- | --- | --- |
| Cyber-Sentry | 8 | Independent September 2025 history; all files were inside `CYBERSENTRY.V2/`. |
| Cyber-Sentry-v2 | 5 | Independent December 2025 root, then December/January updates. |
| Cyber-Sentry-ANITS | 4 | The same history as V2 through `4882d750`; V2's one additional commit changes documentation only. |
| Cyber-Sentry-V2.5 | 5 | Shares V2's history through `93bbe889`, then branches to a directory reorganization and a signed merge. |

V2.5 does not descend from ANITS's final code commit or V2's documentation commit. Selecting V2.5 as the sole replacement would therefore omit the globe UI and related V2/ANITS differences. Separate directories retain both lines of development. The union contains 15 unique original commits, including the existing signed merge.

## Shared architecture

The frontends use React 18, TypeScript, Vite 5, TailwindCSS, shadcn/Radix components, React Router, Framer Motion, Zustand, and Socket.IO Client. The network view is a custom component; its visuals should not be confused with a network discovery service.

The backends use CommonJS Node.js, Express 5, Socket.IO, Chokidar, and an SSH bridge. Despite several database dependencies in `package.json`, the running `index.js` persists decoy configuration in `backend/database.json` using filesystem reads and writes. It does not implement a durable multi-user incident database.

Three Cowrie containers write JSON lines to bind-mounted log directories. `honeypotMonitor.js` converts connection, failed login, successful login, and command events into events including `attack:start`, `attack:login`, `attack:command`, `alert:new`, `graph:command`, `terminal:live`, and `threat-intel:update`. The frontend uses callbacks and Zustand to display them.

Common routes include `/api/health`, `/api/network`, `/api/decoys`, `/api/network/real`, `/api/command/live`, and `/api/chat`. Later versions add `/api/real-ip`, VirusTotal test endpoints, and a synthetic `/api/vt/simulate` endpoint. `/api/network/real` contains fixed example assets and configured honeypot IDs; it is not an inventory scan of real infrastructure.

## Version-specific setup

### Original: `versions/01-original`

The original `CYBERSENTRY.V2` project directory was moved intact here. Its nested `CYBERSENTRY.V2/` directory contains Docker frontend and Nginx files used by the version's Compose file; this nested directory is intentional source content.

Run Compose from `versions/01-original`. Cowrie publishes ports **26022, 26023, and 26024**, while the dashboard and backend use 8080 and 3001. There is no host TCP helper or VirusTotal service in this snapshot. The SSH bridge's default decoy port is 2222 and does not match the published Cowrie port without configuration.

Gemini-related configuration and dependencies exist, but the chat endpoint explicitly returns a canned fallback instead of making a Gemini request. It still checks for configured keys before that fallback. A model adapter and tokenizer are present in `my_cyber_model/`; the backend does not load these files. Their presence does not demonstrate active fine-tuned inference.

### V2: `versions/02-v2`

The frontend package is in the version root; the backend is in `backend/`. Compose builds the frontend with `CYBERSENTRY.V2/frontend.Dockerfile`, which uses `CYBERSENTRY.V2/nginx.conf`.

Compose binds dashboard 8080, backend 3001, and Cowrie 12222–12224 to **127.0.0.1**. The host TCP helper, `backend/src/tcpProxy.js`, listens on 2222–2224 and forwards to the Cowrie ports. Its `/api/real-ip` calls tell the backend the observed client address.

The VirusTotal helper is `backend/src/vtProxy.js`. Its `.env` loader resolves `../../../.env` from `backend/src`, which is one directory above this version root. Set `VIRUSTOTAL_API_KEY` explicitly in the helper's process environment rather than relying on that path. The backend also needs the key and the host proxy to be reachable.

The V2-only `PROJECT_OVERVIEW.md` and `TECHNICAL_DEEP_DIVE.md` remain in this directory as historical documentation.

### ANITS: `variants/anits`

Runtime code, package manifests, Compose configuration, and other non-documentation files match V2. Its README predates V2's documentation commit, and it lacks V2's two additional technical documents. The same helper paths, loopback bindings, and VirusTotal `.env` path issue apply.

### V2.5: `versions/03-v2.5`

The frontend and its package manifest moved to `frontend/`. Nginx configuration and the frontend Dockerfile are there as well. Host helpers moved to `backend/src/proxies/`, so the VirusTotal helper's `../../../.env` lookup now reaches the version root.

Compose publishes 8080, 3001, and 12222–12224 on all host interfaces. The TCP helper still listens on 2222–2224. Direct access to a Docker-published Cowrie port bypasses the helper's real-IP registration.

V2.5 includes Ollama and VirusTotal integrations, but not V2/ANITS's globe components or their `react-globe.gl` and `three` dependencies. It removes the disabled simulation utility files while the client still retains simulation-related methods.

## Verified implementation limits

1. **Containment is not guaranteed host isolation.** Successful login generates containment labels and graph events even when active blocking is disabled. `blockIpWindows()` returns immediately on non-Windows platforms, including the Linux backend container. It suppresses firewall errors, and success-labelled events are not proof that a rule was installed. Sensitive-file matching is a narrow regular expression.
2. **Globe data is a demonstration.** V2 and ANITS load fixed AWS/GCP/Azure region examples from `src/lib/globeData.ts` and randomly update statuses and attack counts every two seconds. There is no live cloud account integration or attacker-location mapping behind these markers.
3. **Simulation and reporting are partial UI scaffolding.** The client still contains `/api/simulation/start` calls, but the backend has no matching route. Earlier simulation engines are no-ops. Report text includes static claims of successful protection; it is not independent evidence of containment. The VT simulation endpoint emits fabricated test data.
4. **Real-IP association is approximate.** The backend's mapping is resolved per honeypot rather than by matching the Cowrie session to a TCP connection. Multiple concurrent clients can be associated incorrectly. A comment says most recent mapping, but the lookup returns the first matching map entry.
5. **Log rotation and partial writes need work.** The watcher tracks byte size, starts at EOF, and only reads when size grows. It does not reset the offset when a log shrinks, nor buffer a JSON line split across reads. Existing log records are not normally replayed at startup.
6. **VirusTotal comments overstate fallback behavior.** IP, URL, and domain lookups use the host helper and return null on helper failure. The file-reputation method uses the direct API, but the log monitor does not automatically invoke it for downloaded files. The helper caches responses and spaces requests, but its limiter is not a serialized concurrent-request queue. IP filtering also excludes all `172.*` addresses rather than only the private range.
7. **Configuration is deployment-specific.** Compose explicitly sets many backend values and only interpolates selected values from `.env`. The Docker backend's default SSH target is localhost:2222, which is not the Cowrie service inside another container. Configure a reachable decoy host/port or disable startup auto-connect. The browser normally contacts backend port 3001 directly, even though Nginx proxies `/api` and `/socket.io`.
8. **The API is a lab interface.** There is no application authentication on decoy creation, real-IP registration, live SSH commands, chat, or test routes. Several Compose deployments and host helpers bind publicly. Backend JSON persistence and browser memory are not an audited incident storage system.
9. **Credentials remain in exact history.** Four distinct credential strings were found in `.env`, the original backend example file, and original Compose configuration. The owner confirmed that they are revoked and requested leaving the files intact. The new root ignore file prevents ordinary staging of new environment files; it cannot hide tracked or historical credentials.
10. **License scope is unresolved.** The backend declares ISC in its package metadata. No standalone project license file was found in the source trees. This consolidation retains source notices and does not assign a new license to the whole repository.

## Validation performed

- Inventory of every exposed source ref, including V2.5's `structure-change` branch and PR head; no tags were present.
- Exact reconstruction and SHA-1 verification of all 15 original commits, 231 unique file blobs, and historical trees. GitHub's existing signed merge object was retained byte-for-byte, including its signature.
- `git fsck --full`, ancestor checks for every original commit, preserved-ref checks, and exact directory tree comparisons against source snapshots.
- Syntax parsing of all 31 backend JavaScript files without starting servers, making external requests, or applying firewall rules.
- Static inspection of manifests, lockfiles, Dockerfiles, Compose paths, Nginx configuration, backend routes, UI wiring, and local imports.

Full frontend builds, dependency installation, Docker Compose execution, SSH interaction, provider API calls, and firewall behavior were not run in this environment. Standalone Node/npm and Docker CLIs were unavailable. The syntax check used the available Node REPL runtime and does not establish dependency or deployment compatibility.
