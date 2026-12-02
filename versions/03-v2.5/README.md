# 🛡️ CyberSentry V2.5 — Interactive Cyber Deception Platform

[![Project Status: Active](https://img.shields.io/badge/Project%20Status-Active-emerald?style=for-the-badge)](https://github.com/)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue?style=for-the-badge)](https://opensource.org/licenses/ISC)
[![React](https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-20.x-339933?style=for-the-badge&logo=node.js)](https://nodejs.org/)
[![Docker](https://img.shields.io/badge/Docker-Supported-2496ED?style=for-the-badge&logo=docker)](https://www.docker.com/)

> A cyber deception platform featuring multi-instance SSH honeypots, real-time Socket.IO telemetry, active automated Windows Firewall containment, VirusTotal threat intelligence enrichment, and local AI threat analysis powered by Ollama.

---

## ⚠️ Disclaimer

> [!CAUTION]
> **FOR AUTHORIZED SECURITY RESEARCH & EDUCATIONAL PURPOSES ONLY**
>
> This platform is a cyber deception tool designed strictly for authorized research and defense testing in a sandbox or controlled network environment. It must **not** be deployed on unauthorized networks or used for offensive actions.
>
> By deploying this software, you assume full responsibility for complying with all applicable local, national, and international laws. No liability is assumed for any misuse, damage, or security issues resulting from this system.

---

## ✨ Features & Capabilities

* **🍯 Multi-Instance Deception**: Deploys three isolated Cowrie SSH honeypots running in lightweight Docker containers.
* **⚡ Real-Time Telemetry Feed**: Streams command executions, credential brute-forcing, and network events instantly to the client via Socket.IO.
* **🌐 Dynamic Network Topology Map**: Displays an interactive, physics-based network visualization built with Framer Motion that updates dynamically when attackers connect, probe, or get contained.
* **🤖 Local AI Threat Analyst**: Integrates with local Ollama instances (e.g., `mistral`) to run automated, real-time natural language threat assessments on attackers' behavior.
* **🔒 Active Containment Engine**: Features automated best-effort Windows Firewall IP blocking (`netsh`) to isolate threat actors upon credential compromise or sensitive file access.
* **🔎 Threat Intelligence Enrichment**: Leverages the VirusTotal API through a custom host-side DNS-bypassing proxy to enrich attacker IPs, domains, and URLs with live threat scores.
* **📂 Monorepo Structure**: Structured as a modular React frontend (Vite + TypeScript + TailwindCSS + shadcn/ui) and Node.js backend.

---

## 🏗️ Technical Architecture

CyberSentry uses a monorepo architecture for coordination between the Docker container network, host-side networking helpers, and the monitoring control center.

```mermaid
graph TD
    subgraph Attacker Network
        A[Attacker PC]
    end

    subgraph Windows Host OS
        subgraph CyberSentry Control Center
            UI[Vite React Dashboard - Port 8080]
            BE[Node.js + Socket.IO Server - Port 3001]
        end

        subgraph Host Proxies
            TCP[TCP Proxy - Port 2222-2224]
            VT[VT Proxy - Port 3002]
        end
    end

    subgraph Docker Bridge Network
        HP1[Cowrie 1 - Port 12222]
        HP2[Cowrie 2 - Port 12223]
        HP3[Cowrie 3 - Port 12224]
    end

    A -->|SSH Port 2222-2224| TCP
    TCP -->|Forwards Connection + Real IP| HP1
    TCP -->|Forwards Connection + Real IP| HP2
    TCP -->|Forwards Connection + Real IP| HP3
    
    HP1 -.->|Logs| BE
    HP2 -.->|Logs| BE
    HP3 -.->|Logs| BE

    BE -->|Real-Time WebSockets| UI
    BE <-->|Threat Intel| VT
    VT <-->|Direct API Queries| VTApi[VirusTotal API]
```

---

## ⚙️ Prerequisites

Ensure your system meets the following prerequisites before building and deploying:

| Software | Version | Purpose |
| :--- | :--- | :--- |
| **Docker Desktop** | Latest stable | Orchestrating multi-container environment |
| **Node.js** | `v20.x` or higher | Running host-side network proxies |
| **Ollama** *(Optional)* | Latest | Hosting local LLMs (`mistral`) for AI Threat Analysis |
| **VirusTotal API Key** *(Optional)* | v3 Free/Premium | Performing automated reputation scans |

---

## 🚀 Quick Start — Steps to Run

Follow these steps to set up, build, and deploy the entire CyberSentry suite:

### Step 1: Start Docker Desktop
Verify that **Docker Desktop** is running and your Docker environment is fully active.

### Step 2: Configure Environment Variables
Create a `.env` file in the project root (you can copy `.env.example` in `backend/.env.example`):
```env
CORS_ORIGIN=*
PORT=3001
COWRIE_LOG_PATHS=/cowrie-logs/log1/cowrie.json,/cowrie-logs/log2/cowrie.json,/cowrie-logs/log3/cowrie.json
VIRUSTOTAL_API_KEY=your_virustotal_api_key_here
ENABLE_VT_ENRICHMENT=true
OLLAMA_URL=http://host.docker.internal:11434
OLLAMA_MODEL=mistral
```

### Step 3: Run the Main Platforms via Docker Compose
Build and run the React frontend, Node.js backend, and the three Cowrie honeypots:
```bash
docker compose up --build -d
```

### Step 4: Launch Host-Side Services
To capture real attacker IPs (instead of internal Docker gateway IPs) and enrich threats without encountering Docker DNS routing limitations, start the following scripts on your Windows host:
```bash
# In Terminal A: Start the TCP Port Forwarding Proxy
node backend/src/proxies/tcpProxy.js

# In Terminal B: Start the VirusTotal API Routing Helper
node backend/src/proxies/vtProxy.js
```

### Step 5: Configure Windows Defender Firewall Ports
To allow incoming traffic from attackers over your local area network (LAN), run **PowerShell as an Administrator** and execute the following rules:
```powershell
netsh advfirewall firewall add rule name="CyberSentry-Frontend" dir=in action=allow protocol=tcp localport=8080
netsh advfirewall firewall add rule name="CyberSentry-Backend" dir=in action=allow protocol=tcp localport=3001
netsh advfirewall firewall add rule name="CyberSentry-Honeypot1" dir=in action=allow protocol=tcp localport=2222
netsh advfirewall firewall add rule name="CyberSentry-Honeypot2" dir=in action=allow protocol=tcp localport=2223
netsh advfirewall firewall add rule name="CyberSentry-Honeypot3" dir=in action=allow protocol=tcp localport=2224
```

### Step 6: Explore the Command Center
Open your browser and navigate to:
👉 **[http://localhost:8080](http://localhost:8080)**

---

## 🛡️ Port Configuration & Reference

| Port | Protocol | Target | Service / Purpose |
| :--- | :--- | :--- | :--- |
| `8080` | TCP | Host to Container | React Frontend Dashboard (Static Web Server) |
| `3001` | TCP | Host to Container | Node.js Express REST API & Socket.IO telemetry |
| `3002` | TCP | Host Loopback | Host-side VirusTotal proxy resolver |
| `2222` | TCP | Host to Proxy | **Honeypot 1** External Entry (TCP Proxy forwarding to `12222`) |
| `2223` | TCP | Host to Proxy | **Honeypot 2** External Entry (TCP Proxy forwarding to `12223`) |
| `2224` | TCP | Host to Proxy | **Honeypot 3** External Entry (TCP Proxy forwarding to `12224`) |

---

## 🎯 Testing & Interacting with Honeypots

To simulate a real infiltration and view live telemetry updates on the dashboard:

### 1. Perform SSH Intrusion
Use any SSH client to connect to one of your honeypots:
```bash
# Option A: Testing locally
ssh -p 2222 admin@localhost

# Option B: Testing across the local network (replace with your host's local IP)
ssh -p 2222 admin@192.168.1.100
```
> [!NOTE]
> **Default Accepted Credentials**:
> * **Username**: `admin` or `root`
> * **Password**: `password123` *(Honeypots are configured to accept these credentials and block other attempts dynamically to keep attackers engaged).*

### 2. Run Deceptive Sandbox Commands
Once inside, execute the following test actions to trigger different layers of the telemetry systems:
```bash
# General diagnostics (emits telemetry updates)
whoami
uname -a

# Access sensitive data (triggers a CRITICAL alert & containment pulse on the map)
cat /etc/passwd

# Remote file retrieval (triggers the VT threat intelligence parser)
wget http://example.com/test-payload.sh
```

---

## 🛑 Teardown & Stop

To safely tear down the containers and remove temporary settings:

### 1. Stop Docker Infrastructure
```bash
docker compose down
```

### 2. Remove Firewall Exceptions (PowerShell as Admin)
```powershell
netsh advfirewall firewall delete rule name="CyberSentry-Frontend"
netsh advfirewall firewall delete rule name="CyberSentry-Backend"
netsh advfirewall firewall delete rule name="CyberSentry-Honeypot1"
netsh advfirewall firewall delete rule name="CyberSentry-Honeypot2"
netsh advfirewall firewall delete rule name="CyberSentry-Honeypot3"
```

---

## 🔧 Troubleshooting

| Problem | Likely Cause | Resolution |
| :--- | :--- | :--- |
| **Honeypots reject connections** | Host TCP proxy isn't active or port conflicts exist. | Verify `node backend/src/proxies/tcpProxy.js` is running and ports `2222-2224` are free on the host. |
| **Attacker IPs show as Docker Gateways** | Attacker connected directly to container rather than host proxy. | Direct attackers to connect to the host ports `2222-2224` instead of internal ports `12222-12224`. |
| **VirusTotal scans return errors** | Docker container lacks external DNS routing or API limit hit. | Ensure the host-side `vtProxy.js` is running and your `VIRUSTOTAL_API_KEY` is active and correct. |
| **AI Analyst is operating offline** | Ollama service is stopped or the model is not downloaded. | Start Ollama on the host and run `ollama run mistral` to download the default analysis model. |

---

## 📜 Project Monorepo Structure

```
Cybersentry/
├── .env                      # Global shared environment parameters
├── .dockerignore             # Workspace-wide Docker exclusions
├── docker-compose.yml        # Multi-container conductor
├── README.md                 # Project handbook (this file)
│
├── frontend/                 # ⚛️ React Dashboard (Vite, TypeScript, TailwindCSS)
│   ├── Dockerfile            # Multi-stage production Nginx compiler
│   ├── nginx.conf            # Custom Nginx routing & reverse-proxy setup
│   ├── package.json          # Node scripts & design dependencies
│   ├── tsconfig.json         # TypeScript configuration
│   ├── vite.config.ts        # Vite configuration
│   ├── src/                  # Client codebase
│   │   ├── components/       # Visual components (topology map, live feeds)
│   │   ├── pages/            # View managers (simulation dashboard)
│   │   ├── store/            # Zustand global state coordinator
│   │   ├── hooks/            # Custom React hooks
│   │   ├── lib/              # Socket & utility modules
│   │   ├── App.tsx           # Application router & entry component
│   │   └── index.css         # Global cyber styling and theme tokens
│   └── public/               # Shared static assets
│
├── backend/                  # 🖥️ Node.js backend & host services
│   ├── Dockerfile            # Lightweight alpine runner
│   ├── package.json          # Server dependencies & nodemon setups
│   └── src/
│       ├── index.js          # Core Express router & Socket.IO server
│       ├── honeypotMonitor.js # Log tailing parser & containment manager
│       ├── sshBridge.js      # Decoy SSH terminal connector
│       ├── virusTotalService.js # Enrichment dispatcher
│       └── proxies/          # 🔀 Host-side network helper engines
│           ├── tcpProxy.js   # Real IP capturing forwarder
│           └── vtProxy.js    # DNS-bypassing VirusTotal router
│
└── cowrie/                   # 🍯 Cowrie Honeypot files
    ├── cowrie1,2,3.cfg       # Dynamic configuration properties
    ├── userdb.txt            # Authorized credential profiles
    └── log1,2,3/             # Dynamic file log mounts
```
