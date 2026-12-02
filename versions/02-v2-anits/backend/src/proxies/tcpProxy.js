/**
 * TCP Proxy for CyberSentry Honeypots
 * 
 * This script runs on the Windows host and:
 * 1. Listens on ports 2222, 2223, 2224
 * 2. Captures the real source IP of incoming connections
 * 3. Forwards traffic to Docker containers on internal ports
 * 4. Notifies the backend about real IP mappings
 */

const net = require('net');
const http = require('http');

// Configuration: Map external ports to container ports
const PROXY_CONFIG = [
    { externalPort: 2222, containerPort: 12222, honeypotId: 'honeypot-1' },
    { externalPort: 2223, containerPort: 12223, honeypotId: 'honeypot-2' },
    { externalPort: 2224, containerPort: 12224, honeypotId: 'honeypot-3' },
];

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001';
const CONTAINER_HOST = process.env.CONTAINER_HOST || 'localhost';

// Store active connections for logging
const activeConnections = new Map();

/**
 * Notify the backend about a real IP connection
 */
function notifyBackend(honeypotId, realIp, sessionId) {
    const data = JSON.stringify({ honeypotId, realIp, sessionId });

    const url = new URL(`${BACKEND_URL}/api/real-ip`);
    const options = {
        hostname: url.hostname,
        port: url.port || 3001,
        path: url.pathname,
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': data.length,
        },
    };

    const req = http.request(options, (res) => {
        if (res.statusCode === 200) {
            console.log(`✅ Backend notified: ${honeypotId} <- ${realIp}`);
        }
    });

    req.on('error', (err) => {
        console.warn(`⚠️  Backend notification failed: ${err.message}`);
    });

    req.write(data);
    req.end();
}

/**
 * Create a TCP proxy for a honeypot
 */
function createProxy(config) {
    const { externalPort, containerPort, honeypotId } = config;

    const server = net.createServer((clientSocket) => {
        const clientAddress = clientSocket.remoteAddress?.replace('::ffff:', '') || 'unknown';
        const clientPort = clientSocket.remotePort;
        const sessionId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

        console.log(`🔗 [${honeypotId}] Connection from ${clientAddress}:${clientPort}`);

        // Store the real IP mapping
        activeConnections.set(sessionId, { realIp: clientAddress, honeypotId });

        // Notify backend about the real IP
        notifyBackend(honeypotId, clientAddress, sessionId);

        // Connect to the Docker container
        const containerSocket = net.createConnection({
            host: CONTAINER_HOST,
            port: containerPort,
        });

        containerSocket.on('connect', () => {
            console.log(`🔀 [${honeypotId}] Forwarding to container port ${containerPort}`);
        });

        // Pipe data bidirectionally
        clientSocket.pipe(containerSocket);
        containerSocket.pipe(clientSocket);

        // Handle errors
        clientSocket.on('error', (err) => {
            console.log(`⚠️  [${honeypotId}] Client error: ${err.message}`);
            containerSocket.destroy();
        });

        containerSocket.on('error', (err) => {
            console.log(`⚠️  [${honeypotId}] Container error: ${err.message}`);
            clientSocket.destroy();
        });

        // Handle disconnect
        clientSocket.on('close', () => {
            console.log(`🔌 [${honeypotId}] Client disconnected: ${clientAddress}`);
            activeConnections.delete(sessionId);
            containerSocket.destroy();
        });

        containerSocket.on('close', () => {
            clientSocket.destroy();
        });
    });

    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.error(`❌ Port ${externalPort} is already in use. Stop Docker containers first or use different ports.`);
        } else {
            console.error(`❌ [${honeypotId}] Server error: ${err.message}`);
        }
    });

    server.listen(externalPort, '0.0.0.0', () => {
        console.log(`🍯 [${honeypotId}] Proxy listening on port ${externalPort} -> ${containerPort}`);
    });

    return server;
}

// Main
console.log('🛡️  CyberSentry TCP Proxy Starting...');
console.log(`📡 Backend URL: ${BACKEND_URL}`);
console.log(`🐳 Container host: ${CONTAINER_HOST}`);
console.log('');

const servers = PROXY_CONFIG.map(createProxy);

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down proxies...');
    servers.forEach((s) => s.close());
    process.exit(0);
});

console.log('');
console.log('✅ All proxies started. Waiting for connections...');
console.log('   Press Ctrl+C to stop.');
console.log('');
