# CyberSentry V2 - Project Overview

> **Created by Team Void**

---

## Executive Summary

**CyberSentry V2** is a **Cyber Deception Platform** designed for educational and authorized security research purposes. It deploys SSH honeypots (using Cowrie) to attract and monitor potential attackers, visualizes attacks in real-time through a modern web dashboard, and provides threat intelligence enrichment via VirusTotal integration.

### Key Capabilities
- **Honeypot Deployment**: Three configurable SSH honeypots running on ports 2222, 2223, 2224
- **Real-Time Monitoring**: Live dashboard showing attack patterns, commands executed, and attacker IPs
- **Threat Intelligence**: VirusTotal API integration for IP/URL reputation analysis
- **AI Analysis**: Optional Ollama LLM integration for automated attack behavior analysis
- **Interactive Visualization**: 3D globe view and network topology graph for attack visualization
- **Containerized Architecture**: Fully Dockerized for easy deployment

---

## Component Hierarchy

```
CYBERSENTRY.V2/
├── Frontend (React + TypeScript + Vite)
│   ├── src/
│   │   ├── components/
│   │   │   ├── ui/                    # Radix UI primitives (49 components)
│   │   │   ├── NetworkGraph.tsx       # Force-directed network visualization
│   │   │   ├── GlobeVisualization.tsx # 3D globe attack map
│   │   │   ├── ThreatIntelPanel.tsx   # VirusTotal threat data display
│   │   │   ├── SecurityAlertFeed.tsx  # Real-time attack alerts
│   │   │   ├── Terminal.tsx           # Interactive terminal emulator
│   │   │   ├── AIChatbot.tsx          # LLM-powered security assistant
│   │   │   └── Layout.tsx             # Main application layout
│   │   ├── pages/
│   │   │   ├── Index.tsx              # Main dashboard
│   │   │   ├── Simulation.tsx         # Attack simulation controls
│   │   │   ├── Setup.tsx              # Configuration page
│   │   │   └── Report.tsx             # Analytics/reporting
│   │   ├── store/
│   │   │   └── networkStore.ts        # Zustand state management
│   │   ├── lib/
│   │   │   ├── socket.ts              # Socket.IO client manager
│   │   │   ├── globeData.ts           # Geographic data for globe
│   │   │   └── utils.ts               # Utility functions
│   │   └── hooks/                     # Custom React hooks
│   └── index.html
│
├── Backend (Node.js + Express + Socket.IO)
│   ├── src/
│   │   ├── index.js                   # Main server, REST API, WebSocket
│   │   ├── honeypotMonitor.js         # Cowrie log watcher & parser
│   │   ├── virusTotalService.js       # VT API integration
│   │   ├── vtProxy.js                 # VT proxy for rate limiting
│   │   ├── tcpProxy.js                # TCP proxy for IP resolution
│   │   ├── sshBridge.js               # SSH session management
│   │   └── routes/                    # Additional API routes
│   └── Dockerfile
│
├── Cowrie Honeypots (Docker containers)
│   ├── cowrie1.cfg, cowrie2.cfg, cowrie3.cfg  # Per-honeypot configs
│   ├── userdb.txt                     # Credentials database
│   └── log1/, log2/, log3/            # JSON log directories
│
└── docker-compose.yml                 # Orchestration configuration
```

---

## Data Flow Logic

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              DATA FLOW DIAGRAM                               │
└─────────────────────────────────────────────────────────────────────────────┘

    ATTACKER                                                          DEFENDER
       │                                                                  │
       │ SSH Connection (Port 2222/2223/2224)                            │
       ▼                                                                  │
┌─────────────┐                                                           │
│  TCP Proxy  │  ─────────  Registers Real IP ────────────────┐          │
│(tcpProxy.js)│                                               │          │
└──────┬──────┘                                               ▼          │
       │                                              ┌──────────────┐    │
       │ Forwards to localhost:12222/12223/12224     │   Backend    │    │
       ▼                                              │  index.js    │    │
┌─────────────┐                                       │  /api/real-ip│    │
│   Cowrie    │                                       └──────┬───────┘    │
│  Honeypots  │                                              │           │
│ (Docker x3) │                                              │           │
└──────┬──────┘                                              │           │
       │                                                      │           │
       │ Writes JSON logs                                     │           │
       ▼                                                      │           │
┌─────────────┐      File Watch (chokidar)      ┌────────────┴─────────┐ │
│ cowrie.json │  ─────────────────────────────▶ │  honeypotMonitor.js   │ │
│   Logs      │                                 │  - Parse events       │ │
└─────────────┘                                 │  - Resolve IPs        │ │
                                                │  - Threat scoring     │ │
                                                └────────────┬──────────┘ │
                                                             │            │
         ┌───────────────────────────────────────────────────┤            │
         │                                                   │            │
         ▼                                                   ▼            │
┌─────────────────┐                              ┌─────────────────────┐   │
│VirusTotal API   │                              │   Socket.IO Server  │   │
│(virusTotalSvc)  │                              │    (Real-time)      │   │
│- IP reputation  │                              └──────────┬──────────┘   │
│- URL analysis   │                                         │             │
└────────┬────────┘                                         │             │
         │                                                   │             │
         │  Enriched threat data                            │             │
         └──────────────────────────────────┬───────────────┘             │
                                            │                             │
                                            ▼                             │
                                 ┌─────────────────────┐                  │
                                 │   React Frontend    │                  │
                                 │  - NetworkGraph     │ ◄────────────────┘
                                 │  - GlobeViz         │    Views Dashboard
                                 │  - ThreatIntelPanel │
                                 │  - AlertFeed        │
                                 └─────────────────────┘
```

### Event Flow Sequence

1. **Connection Initiation**: Attacker connects via SSH to exposed ports (2222-2224)
2. **IP Capture**: TCP proxy intercepts, logs real IP, forwards to Cowrie
3. **Honeypot Interaction**: Cowrie records all commands, credentials, sessions to JSON
4. **Log Monitoring**: `honeypotMonitor.js` watches log files using `chokidar`
5. **Event Processing**: Events are parsed, classified, and scored for threat level
6. **Threat Enrichment**: IPs/URLs are optionally checked against VirusTotal
7. **Real-Time Broadcast**: Processed alerts emitted via Socket.IO
8. **Dashboard Update**: Frontend receives events, updates Zustand store, re-renders UI

---

## Tech-Stack

| Layer | Technology | Version | Purpose |
|-------|------------|---------|---------|
| **Frontend Framework** | React | 18.3.1 | UI rendering |
| **Build Tool** | Vite | 5.4.19 | Fast development & bundling |
| **Language** | TypeScript | 5.8.3 | Type-safe JavaScript |
| **UI Components** | Radix UI | Latest | Accessible primitives |
| **Styling** | TailwindCSS | 3.4.17 | Utility-first CSS |
| **State Management** | Zustand | 5.0.8 | Lightweight store |
| **3D Visualization** | Three.js + react-globe.gl | Latest | Globe visualization |
| **Graph Visualization** | react-force-graph | 1.48.1 | Network topology |
| **Animation** | Framer Motion | 12.23.14 | Smooth transitions |
| **Backend Runtime** | Node.js | Latest | Server environment |
| **Web Framework** | Express | 5.1.0 | REST API |
| **Real-Time Comms** | Socket.IO | 4.8.1 | WebSocket abstraction |
| **File Watching** | Chokidar | 3.5.3 | Log file monitoring |
| **Honeypot** | Cowrie (Docker) | Latest | SSH/Telnet honeypot |
| **Container Orchestration** | Docker Compose | v2+ | Service management |
| **Threat Intel API** | VirusTotal | v3 | IP/URL reputation |
| **LLM (Optional)** | Ollama (Mistral) | - | Attack analysis |

---

## Viability

### ✅ Strengths

| Aspect | Assessment |
|--------|------------|
| **Deployment Simplicity** | Single `docker compose up --build -d` command deploys entire stack |
| **Production-Ready Honeypots** | Uses battle-tested Cowrie project with realistic SSH emulation |
| **Real-Time Visibility** | WebSocket-based updates provide instant attack notifications |
| **Modern UI/UX** | Professional dashboard with 3D visualizations and responsive design |
| **Extensibility** | Modular architecture allows easy addition of new honeypot types |
| **Threat Intelligence** | Built-in VirusTotal integration enriches attack context |
| **Cross-Platform** | Docker-based, runs on Windows, Linux, macOS |

### ⚠️ Considerations

| Aspect | Notes |
|--------|-------|
| **API Rate Limits** | VirusTotal free tier has limited requests; use sparingly |
| **LLM Dependency** | Ollama requires separate installation and GPU for optimal performance |
| **Scale Limitations** | In-memory state (Maps, JSON file) not suited for high-volume production |
| **Network Exposure** | Honeypots must be exposed carefully; firewall configuration required |
| **Educational Focus** | Designed for learning and demos, not enterprise SOC deployment |

### 🎓 Recommended Use Cases

1. **Security Training**: Hands-on learning for SOC analysts and students
2. **Research & Development**: Testing detection algorithms and response playbooks
3. **Demonstrations**: Showcasing cyber deception concepts to stakeholders
4. **CTF Environments**: Controlled attack simulation for competitions
5. **Thesis/Capstone Projects**: Academic security research

### 🔒 Security Notice

> This tool should **ONLY** be deployed on networks you own or have explicit authorization to test. Improper deployment could expose your network to real attackers or create legal liability.

---

**© Team Void** - CyberSentry V2
