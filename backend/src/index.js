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

// Offline response for chatbot
function generateOfflineResponse() {
  return "🔌 **AI Chatbot Offline**\n\nLocal LLM not found. The CyberSentry AI Analyst is operating in offline mode.\n\nTo enable AI features, configure a local LLM service or API connection.\n\nIn the meantime, you can:\n• Monitor the dashboard for real-time threat alerts\n• View the network map for system status\n• Check honeypot activity in the live feed\n\nContact your system administrator to configure AI assistance.";
}

// Chat Endpoint - Currently Offline
app.post('/api/chat', async (req, res) => {
  try {
    console.log('💬 Chat API called - returning offline message');
    const { message } = req.body || {};
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'message is required and must be a string' });
    }

    if (message.trim().length === 0) {
      return res.status(400).json({ error: 'message cannot be empty' });
    }

    // AI Chatbot is offline - return offline message
    const offlineResponse = generateOfflineResponse();
    return res.json({ text: offlineResponse, used: 'offline' });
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



