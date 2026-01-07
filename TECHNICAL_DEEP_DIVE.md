# CyberSentry V2 - Technical Deep Dive

> **A Comprehensive Technical Analysis of the Cyber Deception Platform**  
> Created by Team Void

---

## Executive Summary

**CyberSentry V2** is a full-stack cyber deception platform that combines SSH honeypots, real-time event processing, threat intelligence enrichment, and interactive visualization to detect, analyze, and contain potential attackers in a controlled environment.

### Core Value Proposition
| Capability | Implementation |
|------------|----------------|
| **Attacker Detection** | Cowrie honeypots simulate vulnerable SSH servers to attract and log attacker actions |
| **Real-Time Monitoring** | WebSocket-based event streaming from log files to browser dashboard |
| **Threat Enrichment** | VirusTotal API integration for IP/URL reputation analysis |
| **AI-Powered Analysis** | Optional Ollama LLM integration for automated threat assessment |
| **Visual Intelligence** | Interactive 3D globe and force-directed network graph |
| **Automated Containment** | Windows firewall integration to block malicious IPs |

### System Requirements
- **Docker Desktop** with Docker Compose v2+
- **Node.js 18+** (for local development)
- **Windows 10/11** (for TCP proxy and firewall containment features)
- **VirusTotal API Key** (optional, for threat intel enrichment)
- **Ollama** (optional, for LLM-powered analysis)

---

## Component Hierarchy

```
CYBERSENTRY.V2/
│
├── Frontend Layer ──────────────────────────────────────────────────────────
│   ├── React 18.3 + TypeScript + Vite 5.4
│   │   ├── src/components/
│   │   │   ├── NetworkGraph.tsx       # SVG-based force graph (571 lines)
│   │   │   │   ├── Node rendering with status-based coloring
│   │   │   │   ├── Animated attack lines with particle effects
│   │   │   │   ├── Pan/zoom controls with mouse drag
│   │   │   │   └── Real-time command handler (graph:command events)
│   │   │   │
│   │   │   ├── GlobeVisualization.tsx # Three.js 3D globe (react-globe.gl)
│   │   │   │   ├── Geographic attack origin mapping
│   │   │   │   ├── Arc animations for attack paths
│   │   │   │   └── Click-to-focus region details
│   │   │   │
│   │   │   ├── ThreatIntelPanel.tsx   # VirusTotal data display (14KB)
│   │   │   │   ├── IP reputation (malicious/suspicious/harmless counts)
│   │   │   │   ├── URL/domain analysis results
│   │   │   │   ├── ASN, country, tags from VT
│   │   │   │   └── MITRE ATT&CK tactic/technique mapping
│   │   │   │
│   │   │   ├── Terminal.tsx           # Live attack command viewer
│   │   │   │   ├── Terminal:live event rendering
│   │   │   │   ├── Input/output differentiation
│   │   │   │   └── Auto-scroll with line buffering
│   │   │   │
│   │   │   ├── AIChatbot.tsx          # LLM-powered security assistant
│   │   │   │   ├── REST API calls to /api/chat
│   │   │   │   ├── AI analysis event (ai:analysis) display
│   │   │   │   └── Offline fallback messages
│   │   │   │
│   │   │   └── SecurityAlertFeed.tsx  # Real-time alert notifications
│   │   │       ├── Level-based styling (info/warning/critical/success)
│   │   │       └── Timestamp formatting and auto-expiry
│   │   │
│   │   ├── src/store/networkStore.ts  # Zustand global state (251 lines)
│   │   │   ├── NetworkNode[] - Nodes with status tracking
│   │   │   ├── NetworkLink[] - Attack/connection lines
│   │   │   ├── AlertItem[] - Feed of security alerts
│   │   │   ├── ThreatIntelData - VT reputation, MITRE mapping
│   │   │   └── Simulation state management
│   │   │
│   │   └── src/lib/socket.ts          # Socket.IO client manager (190 lines)
│   │       ├── WebSocket connection with auto-reconnect
│   │       ├── Event handlers for 15+ event types
│   │       ├── Fallback simulation for demo mode
│   │       └── REST API wrapper for /api/* endpoints
│   │
│   └── Build: Vite → Nginx static serving (port 8080)
│
├── Backend Layer ───────────────────────────────────────────────────────────
│   ├── Node.js + Express 5 + Socket.IO 4.8
│   │   ├── src/index.js               # Main server (527 lines)
│   │   │   ├── Express REST API setup
│   │   │   ├── Socket.IO WebSocket server
│   │   │   ├── Real IP mapping storage (Map)
│   │   │   ├── Ollama LLM integration for /api/chat
│   │   │   ├── SSHBridge for live command execution
│   │   │   └── Database persistence (lowdb JSON)
│   │   │
│   │   ├── src/honeypotMonitor.js     # Core event processor (348 lines)
│   │   │   ├── Chokidar file watcher for cowrie.json logs
│   │   │   ├── Event classification by eventid:
│   │   │   │   ├── cowrie.session.connect → attack:start
│   │   │   │   ├── cowrie.login.failed → alert:new (brute-force)
│   │   │   │   ├── cowrie.login.success → containment trigger
│   │   │   │   ├── cowrie.command.input → command analysis
│   │   │   │   └── cowrie.session.closed → cleanup
│   │   │   ├── Heuristic threat scoring (0-100)
│   │   │   │   ├── +20 on session connect
│   │   │   │   ├── +10-25 on login failures (rapid failures = +15 extra)
│   │   │   │   ├── +95 on successful login
│   │   │   │   ├── +10 on suspicious commands
│   │   │   │   └── Decay: -10 per 10 minutes idle
│   │   │   ├── VirusTotal enrichment calls
│   │   │   └── Windows firewall containment (netsh)
│   │   │
│   │   ├── src/virusTotalService.js   # VT API wrapper (347 lines)
│   │   │   ├── getIpReputation(ip) - IP analysis stats
│   │   │   ├── getUrlReputation(url) - URL/domain analysis
│   │   │   ├── getDomainReputation(domain) - Domain lookup
│   │   │   ├── getFileReputation(hash) - Hash lookup (no uploads)
│   │   │   ├── extractUrlsAndDomains(command) - Parser for wget/curl
│   │   │   ├── 24-hour in-memory caching
│   │   │   └── Rate limiting (15s between requests)
│   │   │
│   │   ├── src/vtProxy.js             # VT proxy server (port 3002)
│   │   │   └── Runs on host to bypass Docker DNS issues
│   │   │
│   │   ├── src/tcpProxy.js            # Real IP capture proxy (149 lines)
│   │   │   ├── Listens on 2222/2223/2224
│   │   │   ├── Captures real source IP before forwarding
│   │   │   ├── POSTs to /api/real-ip for tracking
│   │   │   └── Pipes traffic to Docker (12222/12223/12224)
│   │   │
│   │   └── src/sshBridge.js           # SSH session manager
│   │       └── Live command execution via node-ssh
│   │
│   └── Build: Docker container (port 3001)
│
├── Honeypot Layer ──────────────────────────────────────────────────────────
│   ├── Cowrie (cowrie/cowrie Docker image)
│   │   ├── 3 instances: cowrie1, cowrie2, cowrie3
│   │   ├── Internal ports: 12222, 12223, 12224
│   │   ├── Credentials: admin/password123, root/password123
│   │   ├── Logs: cowrie/log{1,2,3}/cowrie.json (NDJSON format)
│   │   └── Fake filesystem and command emulation
│   │
│   └── Configuration:
│       ├── cowrie{1,2,3}.cfg          # Per-honeypot settings
│       └── userdb.txt                 # Credential database
│
└── Orchestration ───────────────────────────────────────────────────────────
    └── docker-compose.yml
        ├── 5 services: cowrie1-3, backend, frontend
        ├── Volume mounts for logs and database
        ├── Environment variable injection
        └── Network configuration with host gateway
```

---

## Data Flow Logic

### Phase 1: Attack Initiation
```
┌─────────────┐      SSH (port 2222)      ┌─────────────┐
│   ATTACKER  │ ─────────────────────────▶│  TCP PROXY  │
│  (External) │                           │ tcpProxy.js │
└─────────────┘                           └──────┬──────┘
                                                 │
         Step 1: tcpProxy.js                     ▼
         ┌──────────────────────────────────────────────────────────┐
         │ const clientAddress = socket.remoteAddress               │
         │ notifyBackend('honeypot-1', clientAddress, sessionId)    │
         │ // POSTs to http://localhost:3001/api/real-ip            │
         └──────────────────────────────────────────────────────────┘
                                                 │
                                                 ▼
                             Forward to localhost:12222
                                                 │
                                                 ▼
                                     ┌─────────────────┐
                                     │     COWRIE      │
                                     │   (Docker)      │
                                     │ Fake SSH Server │
                                     └────────┬────────┘
                                              │
                                              ▼
                         Writes NDJSON to /cowrie-logs/log1/cowrie.json
```

### Phase 2: Event Processing
```
┌────────────────────────────────────────────────────────────────┐
│  cowrie.json (NDJSON format)                                   │
│  {"eventid":"cowrie.session.connect","src_ip":"185.243.115.x"} │
│  {"eventid":"cowrie.login.failed","username":"root",...}       │
│  {"eventid":"cowrie.command.input","input":"wget http://..."}  │
└───────────────────────────────┬────────────────────────────────┘
                                │
            chokidar.watch()    │  File change detected
                                ▼
┌────────────────────────────────────────────────────────────────┐
│  HoneypotMonitor.handleLogChange(filePath)                     │
│                                                                │
│  1. Read only NEW bytes: buffer = fs.readSync(start, end)      │
│  2. Parse each JSON line: JSON.parse(line)                     │
│  3. Route by eventid:                                          │
│     ┌───────────────────────────────────────────────────────┐  │
│     │ cowrie.session.connect                                │  │
│     │   → io.emit('attack:start', { src_ip, honeypotId })   │  │
│     │   → io.emit('graph:command', { action: 'draw-line' }) │  │
│     │   → vtService.getIpReputation(realSrcIp)              │  │
│     │   → io.emit('threat-intel:update', { vtReputation })  │  │
│     └───────────────────────────────────────────────────────┘  │
│     ┌───────────────────────────────────────────────────────┐  │
│     │ cowrie.login.failed                                   │  │
│     │   → io.emit('alert:new', { level: 'warning' })        │  │
│     │   → decayAndBump(ip, 10, 70) // Heuristic scoring     │  │
│     │   → io.emit('threat-intel:update', { confidence })    │  │
│     └───────────────────────────────────────────────────────┘  │
│     ┌───────────────────────────────────────────────────────┐  │
│     │ cowrie.command.input                                  │  │
│     │   → io.emit('terminal:live', { input: command })      │  │
│     │   → extractUrlsAndDomains(command)                    │  │
│     │   → vtService.getUrlReputation(url)                   │  │
│     │   → global.analyzeAttackWithLLM(alert, vtData)        │  │
│     └───────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────┘
```

### Phase 3: Real-Time Frontend Updates
```
┌────────────────────────────────────────────────────────────────┐
│  Socket.IO Server (backend/src/index.js)                       │
│                                                                │
│  io.emit('attack:start', { src_ip, honeypotId })              │
│  io.emit('graph:command', { action, from, to, color })        │
│  io.emit('terminal:live', { input, output })                  │
│  io.emit('alert:new', { text, level })                        │
│  io.emit('threat-intel:update', { property, value })          │
│  io.emit('ai:analysis', { text, type })                       │
└───────────────────────────┬────────────────────────────────────┘
                            │
          WebSocket         │
                            ▼
┌────────────────────────────────────────────────────────────────┐
│  SocketManager (src/lib/socket.ts)                             │
│                                                                │
│  socket.on('graph:command', (data) => {                        │
│    window.handleGraphEvent(data);                              │
│  });                                                           │
│                                                                │
│  socket.on('threat-intel:update', (data) => {                  │
│    window.handleThreatIntelUpdate(data);                       │
│  });                                                           │
└───────────────────────────┬────────────────────────────────────┘
                            │
                            ▼
┌────────────────────────────────────────────────────────────────┐
│  NetworkGraph.tsx - handleGraphEvent(command)                  │
│                                                                │
│  switch (command.action) {                                     │
│    case 'add-node':     addNode({ id, name, type })           │
│    case 'draw-line':    addLink({ source, target, color })    │
│    case 'pulse-node':   updateNode(id, { status: 'scanning' })│
│    case 'contain-attacker': // Draw pulsing SVG ring          │
│    case 'connection-severed': removeLink(id)                  │
│  }                                                             │
└────────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌────────────────────────────────────────────────────────────────┐
│  Zustand Store (networkStore.ts)                               │
│                                                                │
│  nodes: [                                                      │
│    { id: 'attacker', status: 'contained', x: 0, y: -300 },    │
│    { id: 'honeypot-1', status: 'under-attack', ... },         │
│  ]                                                             │
│  links: [                                                      │
│    { id: 'attacker-honeypot-1', status: 'attacking' }         │
│  ]                                                             │
│  threatIntel: {                                                │
│    sourceIp: '185.243.115.105',                               │
│    vtReputation: { malicious: 15, suspicious: 3, ... },       │
│    confidence: 85                                              │
│  }                                                             │
└────────────────────────────────────────────────────────────────┘
```

---

## Tech Stack - Detailed Analysis

### Frontend Technologies

| Technology | Version | Purpose | Key Files |
|------------|---------|---------|-----------|
| **React** | 18.3.1 | Component-based UI | `src/components/*.tsx` |
| **TypeScript** | 5.8.3 | Type safety | `tsconfig.json` |
| **Vite** | 5.4.19 | Dev server + bundler | `vite.config.ts` |
| **Zustand** | 5.0.8 | Lightweight state mgmt | `src/store/networkStore.ts` |
| **Socket.IO Client** | 4.8.1 | WebSocket abstraction | `src/lib/socket.ts` |
| **TailwindCSS** | 3.4.17 | Utility-first styling | `tailwind.config.ts` |
| **Framer Motion** | 12.23.14 | Animations | All components |
| **Three.js** | 0.182.0 | 3D rendering | via `react-globe.gl` |
| **react-globe.gl** | 2.37.0 | Globe visualization | `GlobeVisualization.tsx` |
| **Radix UI** | Latest | Accessible primitives | `src/components/ui/` (49 components) |
| **Recharts** | 2.15.4 | Data charts | Report page |

### Backend Technologies

| Technology | Version | Purpose | Key Files |
|------------|---------|---------|-----------|
| **Node.js** | 18+ | Runtime | - |
| **Express** | 5.1.0 | REST API framework | `backend/src/index.js` |
| **Socket.IO** | 4.8.1 | Real-time events | `backend/src/index.js` |
| **Chokidar** | 3.5.3 | File system watcher | `honeypotMonitor.js` |
| **lowdb** | 7.0.1 | JSON file database | `database.json` |
| **ssh2** | 1.14.0 | SSH2 protocol | `sshBridge.js` |
| **dotenv** | 16.4.5 | Environment config | `.env` loading |

### Infrastructure Technologies

| Technology | Version | Purpose |
|------------|---------|---------|
| **Docker** | Latest | Containerization |
| **Docker Compose** | v2+ | Service orchestration |
| **Cowrie** | Latest | SSH/Telnet honeypot |
| **Nginx** | Alpine | Frontend static serving |
| **VirusTotal API** | v3 | Threat intelligence |
| **Ollama** | Latest | Local LLM (optional) |

---

## Viability Assessment

### ✅ Technical Strengths

| Area | Assessment | Evidence |
|------|------------|----------|
| **Architecture** | ★★★★★ | Clear separation: Frontend/Backend/Honeypots |
| **Real-Time Processing** | ★★★★★ | Sub-second log-to-dashboard latency |
| **Deployment Simplicity** | ★★★★☆ | Single `docker compose up` command |
| **Threat Intelligence** | ★★★★☆ | VT integration with caching and rate limiting |
| **Visualization Quality** | ★★★★★ | Professional 3D globe and network graph |
| **Code Quality** | ★★★★☆ | TypeScript, modular design, clear naming |
| **Error Handling** | ★★★★☆ | Graceful fallbacks, offline modes |

### ⚠️ Limitations and Considerations

| Area | Limitation | Mitigation |
|------|------------|------------|
| **Scalability** | In-memory state (Maps, JSON file) | Suitable for lab/demo; upgrade to Redis/PostgreSQL for production |
| **VT Rate Limits** | 4 requests/min on free tier | 24-hour caching, rate limiter built-in |
| **LLM Dependency** | Ollama requires GPU for good performance | Works without LLM (offline fallback) |
| **Windows-Specific** | Firewall containment only on Windows | Core features work on all platforms |
| **Network Exposure** | Honeypots must be accessible to attackers | Firewall rules, NAT, VPN considerations |
| **Log Storage** | JSON logs grow unbounded | Manual rotation or logrotate setup |

### 📊 Performance Characteristics

| Metric | Observed Value | Notes |
|--------|----------------|-------|
| **Log-to-Dashboard Latency** | ~200ms | Chokidar polling + WebSocket |
| **VT Lookup Time** | 2-5s | Network + VT processing |
| **Frontend Bundle Size** | ~2MB | Includes Three.js for globe |
| **Memory (Backend)** | ~50-100MB | Node.js baseline + caches |
| **Memory (Frontend)** | ~100-200MB | WebGL for globe, DOM for graph |

### 🎯 Ideal Use Cases

1. **Security Education**
   - University courses on network security
   - SOC analyst training programs
   - CTF environments

2. **Research & Development**
   - Testing detection algorithms
   - Developing response playbooks
   - Evaluating deception strategies

3. **Demonstrations**
   - Showcasing cyber deception to stakeholders
   - Security awareness presentations
   - Conference talks and workshops

4. **Proof of Concept**
   - Validating honeypot concepts before enterprise deployment
   - Testing threat intel integrations
   - Prototyping alert workflows

### 🚫 Not Recommended For

| Use Case | Reason |
|----------|--------|
| **Production SOC** | Needs enterprise database, SIEM integration, HA |
| **Internet-Facing (Unsupervised)** | Requires additional hardening and monitoring |
| **High-Volume Log Collection** | JSON file storage doesn't scale |
| **Regulatory Compliance** | No audit logging, encryption at rest |

---

## Socket Event Reference

| Event | Direction | Payload | Purpose |
|-------|-----------|---------|---------|
| `attack:start` | Backend→Frontend | `{ src_ip, timestamp, honeypotId }` | New connection detected |
| `attack:login` | Backend→Frontend | `{ src_ip, username, honeypotId }` | Successful login |
| `attack:command` | Backend→Frontend | `{ src_ip, command, honeypotId }` | Command executed |
| `alert:new` | Backend→Frontend | `{ text, level }` | Security alert |
| `terminal:live` | Backend→Frontend | `{ input?, output?, error? }` | Live terminal feed |
| `graph:command` | Backend→Frontend | `{ action, id?, from?, to?, color? }` | Graph manipulation |
| `threat-intel:update` | Backend→Frontend | `{ property, value }` | VT/heuristic data |
| `ai:analysis` | Backend→Frontend | `{ text, type }` | LLM threat assessment |
| `network:update` | Backend→Frontend | Full network state | Initial sync |

### Graph Command Actions

| Action | Parameters | Effect |
|--------|------------|--------|
| `add-node` | `id, name, type, x?, y?` | Create node |
| `pulse-node` | `id` | 900ms pulse animation |
| `highlight-node` | `id` | Set status to highlighted |
| `draw-line` | `from, to, color?` | Create attack line |
| `attack-initiate` | `from, to, type?, color?` | Attack line + target status |
| `attack-intensify` | `from, to` | Thicker, redder line |
| `breach-success` | `id` | Explosion → compromised |
| `contain-attacker` | `nodeId` | Pulsing containment ring |
| `connection-severed` | `from, to` | Remove line |

---

## Threat Scoring Algorithm

```javascript
// honeypotMonitor.js - Heuristic confidence scoring

const ipState = new Map(); // ip -> { confidence, lastAt, lastFailAt }

function decayAndBump(ip, baseDelta, cap) {
  const st = ipState.get(ip) || { confidence: 0, lastAt: now };
  
  // Decay: -10 per 10 minutes of inactivity
  const decaySteps = Math.floor(elapsed / (10 * 60 * 1000));
  st.confidence = Math.max(0, st.confidence - decaySteps * 10);
  
  // Bump: Add baseDelta, cap at maximum
  st.confidence = Math.min(cap, st.confidence + baseDelta);
  
  return st.confidence;
}

// Scoring events:
// Session connect:     +20 (cap 95)
// Login failure:       +10 (cap 70), +15 extra if rapid (<5s)
// Login success:       +95 (cap 95) - immediate high threat
// Suspicious command:  +10 (cap 90) for nmap, wget, curl, etc.
```

---

## Environment Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3001` | Backend API port |
| `CORS_ORIGIN` | `*` | Allowed CORS origins |
| `COWRIE_LOG_PATHS` | (see docker-compose) | Comma-separated log paths |
| `VIRUSTOTAL_API_KEY` | - | VT API key (optional) |
| `ENABLE_VT_ENRICHMENT` | `true` | Enable VT lookups |
| `ENABLE_CONTAINMENT` | `true` | Auto-block on sensitive access |
| `ENABLE_HEURISTICS` | `true` | Threat scoring algorithm |
| `ENABLE_ACTIVE_BLOCK` | `false` | Windows firewall blocking |
| `OLLAMA_URL` | `http://host.docker.internal:11434` | Ollama API URL |
| `OLLAMA_MODEL` | `mistral` | LLM model name |

---

## Security Considerations

> [!CAUTION]
> **This tool is for EDUCATIONAL and AUTHORIZED TESTING only.**

### Deployment Checklist

- [ ] Deploy only on networks you own or have explicit authorization
- [ ] Configure Windows Firewall rules before starting
- [ ] Use strong, unique passwords for honeypots in production
- [ ] Monitor logs and set up alerting for unusual activity
- [ ] Consider network segmentation (VLAN) for honeypots
- [ ] Regularly update Docker images for security patches
- [ ] Protect your VirusTotal API key

### Known Attack Surface

| Component | Exposure | Mitigation |
|-----------|----------|------------|
| Frontend (8080) | Internal only by default | Behind reverse proxy in production |
| Backend (3001) | Internal only by default | API rate limiting recommended |
| Honeypots (2222-2224) | Must be reachable | TCP proxy captures real IPs |

---

**© Team Void** - CyberSentry V2 Technical Documentation
