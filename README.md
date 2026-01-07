# 🛡️ CyberSentry V2 - Cyber Deception Platform

> **Created by Team Void**

A full-stack cyber deception platform that deploys SSH honeypots to attract, monitor, and contain attackers in real-time with an interactive visualization dashboard.

## ✨ Key Features

| Feature | Description |
|---------|-------------|
| 🍯 **3 SSH Honeypots** | Cowrie-based traps on ports 2222, 2223, 2224 |
| 📊 **Real-Time Dashboard** | Live attack visualization with WebSocket updates |
| 🌐 **3D Globe View** | Geographic attack origin mapping |
| 🔗 **Network Graph** | Interactive force-directed topology |
| 🔍 **VirusTotal Integration** | IP/URL reputation enrichment |
| 🤖 **AI Analysis** | Optional Ollama LLM threat assessment |
| 🛡️ **Auto-Containment** | Windows firewall blocking on breach |



## 🔧 Tech Stack

| Layer | Technologies |
|-------|--------------|
| **Frontend** | React 18, TypeScript, Vite, TailwindCSS, Three.js |
| **Backend** | Node.js, Express 5, Socket.IO |
| **Honeypots** | Cowrie (Docker) |
| **Threat Intel** | VirusTotal API |
| **Orchestration** | Docker Compose |

---

## ⚠️ DISCLAIMER

> [!CAUTION]
> **FOR EDUCATIONAL PURPOSES ONLY**
>
> This tool is designed strictly for **authorized security research purposes**. It is NOT intended to harm, attack, isolate, or disrupt any organization, network, or individual.
>
> **By using this software, you agree to:**
> - Only deploy on networks you own or have explicit written permission to test
> - Not use this tool for any malicious, illegal, or unauthorized activities
> - Accept full responsibility for any consequences of misuse
> - Comply with all applicable local, state, and federal laws
>
> The creators (Team Void) assume NO liability for any legal issues, or consequences like locking out yourslef or your network arising from the use or misuse of this tool.

---

## 🚀 Quick Start - Steps to Run

### Step 1: Start Docker Desktop
Ensure Docker Desktop is running on your machine.

### Step 2: Deploy CyberSentry
```bash
docker compose up --build -d
```

### Step 3: Open Firewall Ports (Run PowerShell as Administrator & Run commands one by one)
```powershell
netsh advfirewall firewall add rule name="CyberSentry-Frontend" dir=in action=allow protocol=tcp localport=8080
netsh advfirewall firewall add rule name="CyberSentry-Backend" dir=in action=allow protocol=tcp localport=3001
netsh advfirewall firewall add rule name="CyberSentry-Honeypot1" dir=in action=allow protocol=tcp localport=12222
netsh advfirewall firewall add rule name="CyberSentry-Honeypot2" dir=in action=allow protocol=tcp localport=12223
netsh advfirewall firewall add rule name="CyberSentry-Honeypot3" dir=in action=allow protocol=tcp localport=12224
```

### Step 4: Access Dashboard
Open your browser: `http://localhost:8080`

---

## 🌐 Network Setup Guide

### Find Your IP Address (Victim PC)

**Windows:**
```powershell
ipconfig
```
Look for `IPv4 Address` (e.g., `192.168.1.100`)

**Linux/macOS:**
```bash
ip addr show  # or ifconfig
```

---

## 🔌 SSH Commands to Test Honeypots

### Option A: Local Deployment (Same Machine)
```bash
ssh -p 2222 admin@localhost    # Honeypot 1
ssh -p 2223 admin@localhost    # Honeypot 2
ssh -p 2224 admin@localhost    # Honeypot 3
```
**Password:** `password123`

### Option B: Network Deployment (Attacker → Victim PC)
Replace `<VICTIM_IP>` with the actual IP address (e.g., `192.168.1.100`):
```bash
ssh -p 2222 admin@<VICTIM_IP>  # Honeypot 1
ssh -p 2223 admin@<VICTIM_IP>  # Honeypot 2
ssh -p 2224 admin@<VICTIM_IP>  # Honeypot 3
```
**Password:** `password123`

example SSH Command : 

```bash
ssh -p 2222 admin@<192.168.1.100>
```
---

## 📊 Port Reference

| Port | Service | Description |
|------|---------|-------------|
| `8080` | Frontend | Web Dashboard |
| `3001` | Backend | API Server |
| `2222` | Honeypot 1 | SSH Trap |
| `2223` | Honeypot 2 | SSH Trap |
| `2224` | Honeypot 3 | SSH Trap |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    DEFENDER PC (Running CyberSentry)            │
├─────────────────────────────────────────────────────────────────┤
│   ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│   │  Honeypot 1  │  │  Honeypot 2  │  │  Honeypot 3  │          │
│   │   Port 2222  │  │   Port 2223  │  │   Port 2224  │          │
│   └──────┬───────┘  └──────┬───────┘  └──────┬───────┘          │
│          └────────────────┬┴─────────────────┘                   │
│                    ┌──────▼──────┐                               │
│                    │   Backend   │ ← Real-time Log Analysis      │
│                    │  Port 3001  │                               │
│                    └──────┬──────┘                               │
│                    ┌──────▼──────┐                               │
│                    │  Frontend   │ ← Dashboard UI                │
│                    │  Port 8080  │                               │
│                    └─────────────┘                               │
└─────────────────────────────────────────────────────────────────┘
                              ▲
                              │ SSH (Attack)
┌─────────────────────────────┴───────────────────────────────────┐
│                       ATTACKER PC                                │
│                  (Same Network as Defender)                      │
└─────────────────────────────────────────────────────────────────┘
```

---

## ⚙️ Prerequisites

| Software | Version | Purpose |
|----------|---------|---------|
| Docker Desktop | Latest | Container runtime |
| Docker Compose | v2.x+ | Orchestration (included with Docker Desktop) |


---

## 🎯 Testing the Honeypots

Once connected to a honeypot, try these commands (all will be logged):
```bash
whoami
uname -a
cat /etc/passwd
ls -la /
wget http://example.com/test
```

**What happens during an attack:**
1. Attacker connects to honeypot
2. Cowrie logs all commands and keystrokes
3. Backend processes logs in real-time
4. Dashboard displays live attack data

---

## 🛑 Stopping CyberSentry

```bash
docker compose down
```

### Remove Firewall Rules (Windows)
```powershell
netsh advfirewall firewall delete rule name="CyberSentry-Frontend"
netsh advfirewall firewall delete rule name="CyberSentry-Backend"
netsh advfirewall firewall delete rule name="CyberSentry-Honeypot1"
netsh advfirewall firewall delete rule name="CyberSentry-Honeypot2"
netsh advfirewall firewall delete rule name="CyberSentry-Honeypot3"
```

---

## 🔧 Troubleshooting

| Issue | Solution |
|-------|----------|
| Docker containers not starting | Run `docker ps -a` and `docker logs cowrie1` |
| Cannot connect to honeypot | Check firewall rules and verify Docker is running |
| Dashboard not loading | Ensure port 8080 is free, check `docker logs cybersentry-frontend` |
| Logs not appearing | Restart backend: `docker compose restart backend` |

---

## 📜 Credentials

| Username | Password |
|----------|----------|
| `admin` | `password123` |
| `root` | `password123` |

---

## 📚 Documentation

- **[PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md)** - High-level architecture and features
- **[TECHNICAL_DEEP_DIVE.md](TECHNICAL_DEEP_DIVE.md)** - Comprehensive technical documentation

---

## 📝 License

This project is for **Security purposes only**.

---

**© Team Void** - CyberSentry V2
