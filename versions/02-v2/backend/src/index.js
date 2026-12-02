const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
// Load environment variables from possible locations (nested repo layout)
(() => {
  try {
    const dotenv = require('dotenv');
    const candidates = [
      path.join(__dirname, '.env'), // backend/src/.env (unlikely)
      path.join(__dirname, '..', '.env'), // backend/.env
      path.join(__dirname, '..', '..', '.env'), // project inner root
      path.join(__dirname, '..', '..', '..', '.env'), // project outer root
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        dotenv.config({ path: p });
        break;
      }
    }
  } catch (_) {
    // dotenv not installed yet; will be installed via package.json
  }
})();

// Simulation engine disabled in live mode
const { startSimulation } = require('./utils/simulationEngine');
const SSHBridge = require('./sshBridge');
const HoneypotMonitor = require('./honeypotMonitor');
// Gemini AI integration removed - chatbot operates in offline mode

// Lightweight JSON persistence (avoid ESM/CJS lowdb friction)
const dbPath = path.join(__dirname, '..', 'database.json');
let db = { decoys: [], isSimulating: false };

const app = express();
// CORS
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const server = http.createServer(app);
const io = new Server(server, {
  path: '/socket.io',
  transports: ['websocket', 'polling'],
  pingInterval: 25000,
  pingTimeout: 60000,
  allowEIO3: true,
  cors: {
    origin: CORS_ORIGIN || '*',
    methods: ['GET', 'POST'],
  },
});

app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json());

// Optional additional routes
try {
  const extraRoutes = require('./routes/api');
  app.use('/api', extraRoutes);
} catch (_) {
  // routes are optional
}

// Database initialization and helpers
async function initDb() {
  try {
    if (fs.existsSync(dbPath)) {
      const raw = fs.readFileSync(dbPath, 'utf8');
      db = JSON.parse(raw || '{}');
    }
    db.decoys ||= [];
    db.isSimulating ||= false;
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
    console.log('✅ Database initialized successfully');
  } catch (error) {
    console.error('❌ Database initialization failed:', error.message);
    throw error;
  }
}

async function dbRead() {
  try {
    if (fs.existsSync(dbPath)) {
      const raw = fs.readFileSync(dbPath, 'utf8');
      db = JSON.parse(raw || '{}');
      db.decoys ||= [];
      db.isSimulating ||= false;
    }
  } catch (error) {
    console.warn('DB read warning:', error.message);
  }
}

async function dbWrite() {
  try {
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
  } catch (error) {
    console.warn('DB write warning:', error.message);
  }
}

// Real IP Mapping - stores actual IPs from TCP proxy
// Key: Docker IP (172.18.0.1), Value: { realIp, honeypotId, timestamp }
const realIpMapping = new Map();

// Clean up old IP mappings (older than 5 minutes)
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of realIpMapping) {
    if (now - value.timestamp > 5 * 60 * 1000) {
      realIpMapping.delete(key);
    }
  }
}, 60000);

// Get real IP for a honeypot (most recent connection)
function getRealIp(honeypotId) {
  for (const [, value] of realIpMapping) {
    if (value.honeypotId === honeypotId) {
      return value.realIp;
    }
  }
  return null;
}

// Endpoint for TCP proxy to register real IPs
app.post('/api/real-ip', express.json(), (req, res) => {
  const { honeypotId, realIp, sessionId } = req.body;
  if (!honeypotId || !realIp) {
    return res.status(400).json({ error: 'honeypotId and realIp required' });
  }

  realIpMapping.set(sessionId || `${honeypotId}-${Date.now()}`, {
    realIp,
    honeypotId,
    timestamp: Date.now()
  });

  console.log(`📍 Real IP registered: ${honeypotId} <- ${realIp}`);
  res.json({ success: true });
});

// VirusTotal test endpoints
const vtService = require('./virusTotalService');

// Test VT API with a URL
app.get('/api/vt/test-url', async (req, res) => {
  const url = req.query.url || 'http://example.com';
  try {
    console.log(`[VT-TEST] Testing URL: ${url}`);
    const result = await vtService.getUrlReputation(url);
    res.json({ success: true, url, result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Test VT API with a domain
app.get('/api/vt/test-domain', async (req, res) => {
  const domain = req.query.domain || 'example.com';
  try {
    console.log(`[VT-TEST] Testing domain: ${domain}`);
    const result = await vtService.getDomainReputation(domain);
    res.json({ success: true, domain, result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Simulate VT threat intel update (for testing frontend)
app.post('/api/vt/simulate', async (req, res) => {
  const testData = {
    url: 'http://malware-test.example.com',
    malicious: 15,
    suspicious: 3,
    harmless: 60,
    reputation: -45,
    threatFamily: 'Trojan.Generic',
    malwareClassification: 'trojan',
    categories: ['malware', 'phishing']
  };
  io.emit('threat-intel:update', { property: 'vtUrlReputation', value: testData });
  console.log('[VT-TEST] Simulated VT data emitted to frontend');
  res.json({ success: true, emitted: testData });
});

// Export getRealIp for honeypotMonitor
global.getRealIp = getRealIp;

// AI Chatbot is currently offline - no API integration

// REST API Endpoints
app.get('/api/network', async (req, res) => {
  try {
    await dbRead();
    res.json(db);
  } catch (error) {
    console.error('Error reading network data:', error);
    res.status(500).json({ error: 'Failed to read network data' });
  }
});

app.post('/api/decoys', async (req, res) => {
  try {
    // Input validation
    const { name, type, target } = req.body;
    if (!name || !type || !target) {
      return res.status(400).json({ error: 'name, type, and target are required' });
    }

    await dbRead();
    const newDecoy = {
      id: `decoy-${Date.now()}`,
      name: String(name).trim(),
      type: String(type).trim(),
      target: String(target).trim(),
      status: 'normal',
      ...req.body
    };
    db.decoys.push(newDecoy);
    await dbWrite();
    io.emit('network:update', db);
    res.json(newDecoy);
  } catch (error) {
    console.error('Error creating decoy:', error);
    res.status(500).json({ error: 'Failed to create decoy' });
  }
});

// Live command to decoy via SSH
app.post('/api/command/live', async (req, res) => {
  try {
    const { command, sessionId = 'live-session' } = req.body || {};
    if (!command || typeof command !== 'string') {
      return res.status(400).json({ error: 'command is required and must be a string' });
    }

    // Basic command sanitization
    const sanitizedCommand = command.trim();
    if (sanitizedCommand.length === 0) {
      return res.status(400).json({ error: 'command cannot be empty' });
    }

    const result = await sshBridge.executeLiveCommand(sanitizedCommand, sessionId, io);
    return res.json({ success: true, output: result.stdout, error: result.stderr });
  } catch (err) {
    console.error('SSH command execution failed:', err);
    return res.status(500).json({ error: String(err.message || err) });
  }
});

// Real network status (static sample; in practice, load from DB or discovery)
app.get('/api/network/real', async (req, res) => {
  // Static real assets for demo; extend as needed
  const realAssets = [
    { id: 'web-server', name: 'Web Prod', type: 'real', status: 'normal' },
    { id: 'db-server', name: 'Database', type: 'real', status: 'normal' }
  ];
  // Honeypots derived from configured monitors
  const configured = (global.__honeypots || []).map((hp) => hp.id);
  const hpIds = [...configured];
  // Pad up to 3 honeypots for UI layout if fewer are configured
  for (let i = hpIds.length; i < 3; i++) {
    hpIds.push(`honeypot-${i + 1}`);
  }
  const honeypots = hpIds.map((id, i) => ({ id, name: `Honeypot ${i + 1}`, type: 'honeypot', status: 'waiting' }));
  res.json({ nodes: [...realAssets, ...honeypots], isLive: true });
});

// Ollama configuration
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'mistral';

// CyberSentry system prompt for the AI (kept concise for faster responses)
const CYBERSENTRY_SYSTEM_PROMPT = `You are CyberSentry AI, a cybersecurity analyst. Be brief and direct. Help with: threat analysis, honeypot activity, MITRE ATT&CK tactics, and defense recommendations. Keep answers under 3 sentences unless more detail is asked.`;

// Offline response for chatbot
function generateOfflineResponse() {
  return "🔌 **AI Chatbot Offline**\n\nLocal LLM not found at " + OLLAMA_URL + ". The CyberSentry AI Analyst is operating in offline mode.\n\nTo enable AI features:\n1. Install Ollama: https://ollama.ai\n2. Run: ollama run " + OLLAMA_MODEL + "\n3. Ensure Ollama is running on port 11434\n\nIn the meantime, you can:\n• Monitor the dashboard for real-time threat alerts\n• View the network map for system status\n• Check honeypot activity in the live feed";
}

// Store recent attack context for LLM analysis
const attackContext = {
  commands: [],
  vtData: null,
  sourceIp: null,
  maxCommands: 10
};

// Add command to attack context
function addAttackContext(cmd) {
  attackContext.commands.push(cmd);
  if (attackContext.commands.length > attackContext.maxCommands) {
    attackContext.commands.shift();
  }
}

// Automatic LLM threat analysis
async function analyzeAttackWithLLM(alertData, vtData = null) {
  const threatAnalysisPrompt = `You are CyberSentry AI Threat Analyst. Analyze this honeypot attack and provide a brief threat assessment.

ATTACK DATA:
- Alert: ${alertData.text || alertData}
- Source IP: ${attackContext.sourceIp || 'Unknown'}
- Recent Commands: ${attackContext.commands.slice(-5).join(', ') || 'None captured'}

${vtData ? `VIRUSTOTAL ANALYSIS:
- URL/Domain: ${vtData.url || vtData.domain || 'N/A'}
- Malicious: ${vtData.malicious || 0} engines
- Reputation: ${vtData.reputation || 'N/A'}
- Threat Family: ${vtData.threatFamily || 'Unknown'}
- Classification: ${vtData.malwareClassification || 'Unknown'}` : ''}

Provide a brief threat assessment (2-3 sentences) including:
1. Threat severity (Low/Medium/High/Critical)
2. Attack type/technique
3. Recommended action`;

  try {
    const url = `${OLLAMA_URL}/api/generate`;
    const payload = {
      model: OLLAMA_MODEL,
      prompt: threatAnalysisPrompt,
      stream: false,
      options: {
        temperature: 0.3,
        num_predict: 150,
        num_ctx: 1024
      }
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`Ollama error: ${response.status}`);
    }

    const data = await response.json();
    return data.response || 'Analysis unavailable';
  } catch (err) {
    console.warn('[LLM] Analysis failed:', err.message);
    return null;
  }
}

// Export for use in honeypotMonitor
global.analyzeAttackWithLLM = analyzeAttackWithLLM;
global.addAttackContext = addAttackContext;
global.attackContext = attackContext;

// Call Ollama API for chat completion
async function callOllama(userMessage) {
  const url = `${OLLAMA_URL}/api/generate`;

  const payload = {
    model: OLLAMA_MODEL,
    prompt: `${CYBERSENTRY_SYSTEM_PROMPT}\n\nUser: ${userMessage}\n\nAssistant:`,
    stream: false,
    options: {
      temperature: 0.5,
      top_p: 0.8,
      num_predict: 250,      // Balanced for complete responses
      num_ctx: 1024,         // Reasonable context
      stop: ["User:", "\n\nUser", "\nUser:"]
    }
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  return data.response || data.message?.content || 'No response from model';
}

// Chat Endpoint - Connected to Ollama LLM
app.post('/api/chat', async (req, res) => {
  try {
    const { message } = req.body || {};
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'message is required and must be a string' });
    }

    if (message.trim().length === 0) {
      return res.status(400).json({ error: 'message cannot be empty' });
    }

    console.log('💬 Chat API called - querying Ollama LLM');

    // Try to call Ollama
    try {
      const aiResponse = await callOllama(message.trim());
      console.log('✅ Ollama response received');
      return res.json({ text: aiResponse, used: 'ollama' });
    } catch (ollamaError) {
      console.warn('⚠️ Ollama unavailable:', ollamaError.message);
      // Fall back to offline message if Ollama is not available
      return res.json({ text: generateOfflineResponse(), used: 'offline' });
    }
  } catch (err) {
    console.error('Chat endpoint error:', err);
    return res.json({ text: generateOfflineResponse(), used: 'offline' });
  }
});

// Socket.IO connection handling
io.on('connection', async (socket) => {
  try {
    await dbRead();
    socket.emit('network:update', db);
    // Emit a test alert on connect to verify frontend wiring
    socket.emit('alert:new', { text: 'Connected to CyberSentry backend', level: 'info' });
    console.log('🔌 Client connected:', socket.id);

    socket.on('disconnect', () => {
      console.log('🔌 Client disconnected:', socket.id);
    });
  } catch (error) {
    console.error('Socket connection error:', error);
    socket.emit('error', { message: 'Failed to initialize connection' });
  }
});

const PORT = process.env.PORT || 3001;

const sshBridge = new SSHBridge();

// Ensure required directories exist
function ensureDirectories() {
  const cowrieDir = path.join(__dirname, '..', 'cowrie', 'log');
  if (!fs.existsSync(cowrieDir)) {
    fs.mkdirSync(cowrieDir, { recursive: true });
    console.log('📁 Created cowrie log directory');
  }
}

// Initialize application
async function startServer() {
  try {
    await initDb();
    ensureDirectories();

    server.listen(PORT, () => {
      console.log(`🚀 Backend running on port ${PORT}`);
      console.log(`📊 Dashboard available at http://localhost:${PORT}`);
    });

    // Start honeypot monitors
    try {
      let rawPaths = process.env.COWRIE_LOG_PATHS
        ? process.env.COWRIE_LOG_PATHS.split(',').map((s) => s.trim()).filter(Boolean)
        : [];

      // Resolve relative paths from project root (two levels up from backend/src)
      const projectRoot = path.join(__dirname, '..', '..');
      rawPaths = rawPaths.map((p) => path.isAbsolute(p) ? p : path.join(projectRoot, p));

      // Auto-detect mounted cowrie logs in container/dev if env not set
      if (!rawPaths.length) {
        const candidates = [
          path.join('/', 'cowrie-logs', 'log1', 'cowrie.json'),
          path.join('/', 'cowrie-logs', 'log2', 'cowrie.json'),
          path.join('/', 'cowrie-logs', 'log3', 'cowrie.json'),
        ];
        rawPaths = candidates.filter((p) => {
          try { return fs.existsSync(p); } catch { return false; }
        });
      }
      const defaultPath = process.env.COWRIE_LOG_PATH || path.join(__dirname, '..', 'cowrie', 'log', 'cowrie.json');
      const paths = rawPaths.length ? rawPaths : [defaultPath];

      global.__honeypots = [];
      paths.forEach((p, idx) => {
        const id = `honeypot-${idx + 1}`;
        const monitor = new HoneypotMonitor(p, io, id);
        try {
          monitor.start();
          console.log(`🍯 Honeypot monitor started [${id}] -> ${p}`);
          global.__honeypots.push({ id, path: p });
        } catch (e) {
          console.warn(`⚠️  Honeypot monitor failed to start [${id}]:`, String(e));
        }
      });
      if (!paths.length) console.warn('⚠️  No honeypot log paths configured');
    } catch (e) {
      console.warn('⚠️  Honeypot monitors failed to initialize:', String(e));
    }

    // Attempt decoy SSH connection (optional)
    try {
      const autoConnect = String(process.env.SSH_AUTO_CONNECT || 'true').toLowerCase() !== 'false';
      if (!autoConnect) {
        console.log('🔒 SSH auto-connect disabled (set SSH_AUTO_CONNECT=true to enable)');
      } else {
        const connected = await sshBridge.connectToDecoy();
        if (connected) {
          console.log('✅ SSH bridge connected - Ready for real attacks');
        } else {
          console.warn('⚠️  SSH bridge connection failed - Live commands unavailable');
        }
      }
    } catch (error) {
      console.warn('⚠️  SSH bridge initialization failed:', error.message);
    }

  } catch (error) {
    console.error('❌ Server startup failed:', error);
    process.exit(1);
  }
}

startServer();



