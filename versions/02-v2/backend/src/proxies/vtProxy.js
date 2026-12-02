/**
 * VirusTotal Proxy Service for CyberSentry
 * 
 * This proxy runs on the Windows HOST machine (not in Docker)
 * to handle VirusTotal API calls, bypassing Docker's DNS issues.
 * 
 * The Docker backend calls this proxy via host.docker.internal:3002
 * and this proxy makes the actual VT API requests.
 * 
 * Usage: node backend/src/proxies/vtProxy.js
 */

const http = require('http');
const https = require('https');

const PORT = process.env.VT_PROXY_PORT || 3002;
const VT_API_KEY = process.env.VIRUSTOTAL_API_KEY || '';
const VT_API_BASE = 'https://www.virustotal.com/api/v3';

// In-memory cache
const cache = new Map();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// Rate limiting
let lastRequestTime = 0;
const RATE_LIMIT_MS = 15000; // 15 seconds between requests

console.log('🛡️  CyberSentry VT Proxy Starting...');

// Load API key from .env file if not set
if (!VT_API_KEY) {
    try {
        const fs = require('fs');
        const path = require('path');
        const envPath = path.join(__dirname, '../../../.env');
        if (fs.existsSync(envPath)) {
            const envContent = fs.readFileSync(envPath, 'utf8');
            const match = envContent.match(/VIRUSTOTAL_API_KEY=(.+)/);
            if (match && match[1]) {
                process.env.VIRUSTOTAL_API_KEY = match[1].trim();
                console.log('✅ Loaded VT API key from .env file');
            }
        }
    } catch (e) {
        console.error('⚠️  Could not load .env file:', e.message);
    }
}

function getApiKey() {
    return process.env.VIRUSTOTAL_API_KEY || '';
}

function checkCache(key) {
    const cached = cache.get(key);
    if (cached && (Date.now() - cached.timestamp) < CACHE_TTL_MS) {
        console.log(`[VT-PROXY] Cache hit: ${key}`);
        return cached.data;
    }
    return null;
}

function setCache(key, data) {
    cache.set(key, { data, timestamp: Date.now() });
    console.log(`[VT-PROXY] Cached: ${key}`);
}

async function waitForRateLimit() {
    const now = Date.now();
    const timeSince = now - lastRequestTime;
    if (timeSince < RATE_LIMIT_MS) {
        const waitTime = RATE_LIMIT_MS - timeSince;
        console.log(`[VT-PROXY] Rate limiting: waiting ${waitTime}ms`);
        await new Promise(r => setTimeout(r, waitTime));
    }
    lastRequestTime = Date.now();
}

function makeVTRequest(endpoint) {
    return new Promise((resolve, reject) => {
        const apiKey = getApiKey();
        if (!apiKey) {
            return reject(new Error('VT API key not configured'));
        }

        const url = `${VT_API_BASE}${endpoint}`;
        console.log(`[VT-PROXY] Requesting: ${url}`);

        const options = {
            method: 'GET',
            headers: {
                'x-apikey': apiKey,
                'Accept': 'application/json'
            }
        };

        const req = https.request(url, options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                if (res.statusCode === 429) {
                    return reject(new Error('VT_RATE_LIMITED'));
                }
                if (res.statusCode === 404) {
                    return resolve(null);
                }
                if (res.statusCode !== 200) {
                    return reject(new Error(`VT API error: ${res.statusCode}`));
                }
                try {
                    resolve(JSON.parse(data));
                } catch (e) {
                    reject(new Error('Failed to parse VT response'));
                }
            });
        });

        req.on('error', reject);
        req.setTimeout(30000, () => {
            req.destroy();
            reject(new Error('Request timeout'));
        });
        req.end();
    });
}

async function handleIpLookup(ip) {
    const cacheKey = `ip:${ip}`;
    const cached = checkCache(cacheKey);
    if (cached) return cached;

    await waitForRateLimit();
    const data = await makeVTRequest(`/ip_addresses/${ip}`);
    if (!data || !data.data) return null;

    const attrs = data.data.attributes || {};
    const stats = attrs.last_analysis_stats || {};

    const result = {
        malicious: stats.malicious || 0,
        suspicious: stats.suspicious || 0,
        harmless: stats.harmless || 0,
        undetected: stats.undetected || 0,
        country: attrs.country || null,
        asn: attrs.asn ? `AS${attrs.asn}` : null,
        asOwner: attrs.as_owner || null,
        tags: attrs.tags || [],
        network: attrs.network || null,
        reputation: attrs.reputation || 0
    };

    setCache(cacheKey, result);
    return result;
}

async function handleUrlLookup(url) {
    const cacheKey = `url:${url}`;
    const cached = checkCache(cacheKey);
    if (cached) return cached;

    await waitForRateLimit();
    const urlId = Buffer.from(url).toString('base64').replace(/=/g, '');
    const data = await makeVTRequest(`/urls/${urlId}`);
    if (!data || !data.data) return null;

    const attrs = data.data.attributes || {};
    const stats = attrs.last_analysis_stats || {};
    const threatNames = attrs.threat_names || [];
    const popularThreat = attrs.popular_threat_classification || {};

    const result = {
        url: url,
        malicious: stats.malicious || 0,
        suspicious: stats.suspicious || 0,
        harmless: stats.harmless || 0,
        undetected: stats.undetected || 0,
        categories: Object.values(attrs.categories || {}),
        reputation: attrs.reputation || 0,
        threatNames: threatNames.slice(0, 5),
        threatFamily: popularThreat.suggested_threat_label || null,
        malwareClassification: popularThreat.popular_threat_category?.[0]?.value || null
    };

    setCache(cacheKey, result);
    return result;
}

async function handleDomainLookup(domain) {
    const cacheKey = `domain:${domain}`;
    const cached = checkCache(cacheKey);
    if (cached) return cached;

    await waitForRateLimit();
    const data = await makeVTRequest(`/domains/${domain}`);
    if (!data || !data.data) return null;

    const attrs = data.data.attributes || {};
    const stats = attrs.last_analysis_stats || {};
    const popularThreat = attrs.popular_threat_classification || {};

    const result = {
        domain: domain,
        malicious: stats.malicious || 0,
        suspicious: stats.suspicious || 0,
        harmless: stats.harmless || 0,
        undetected: stats.undetected || 0,
        categories: Object.values(attrs.categories || {}),
        reputation: attrs.reputation || 0,
        registrar: attrs.registrar || null,
        threatFamily: popularThreat.suggested_threat_label || null,
        malwareClassification: popularThreat.popular_threat_category?.[0]?.value || null
    };

    setCache(cacheKey, result);
    return result;
}

const server = http.createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const url = new URL(req.url, `http://localhost:${PORT}`);
    const path = url.pathname;

    console.log(`[VT-PROXY] ${req.method} ${path}`);

    try {
        if (path === '/health') {
            res.writeHead(200);
            res.end(JSON.stringify({ status: 'ok', hasApiKey: !!getApiKey() }));
            return;
        }

        if (path === '/ip' && req.method === 'GET') {
            const ip = url.searchParams.get('ip');
            if (!ip) {
                res.writeHead(400);
                res.end(JSON.stringify({ error: 'ip parameter required' }));
                return;
            }
            const result = await handleIpLookup(ip);
            res.writeHead(200);
            res.end(JSON.stringify({ success: true, result }));
            return;
        }

        if (path === '/url' && req.method === 'GET') {
            const targetUrl = url.searchParams.get('url');
            if (!targetUrl) {
                res.writeHead(400);
                res.end(JSON.stringify({ error: 'url parameter required' }));
                return;
            }
            const result = await handleUrlLookup(targetUrl);
            res.writeHead(200);
            res.end(JSON.stringify({ success: true, result }));
            return;
        }

        if (path === '/domain' && req.method === 'GET') {
            const domain = url.searchParams.get('domain');
            if (!domain) {
                res.writeHead(400);
                res.end(JSON.stringify({ error: 'domain parameter required' }));
                return;
            }
            const result = await handleDomainLookup(domain);
            res.writeHead(200);
            res.end(JSON.stringify({ success: true, result }));
            return;
        }

        res.writeHead(404);
        res.end(JSON.stringify({ error: 'Not found', endpoints: ['/health', '/ip?ip=', '/url?url=', '/domain?domain='] }));

    } catch (error) {
        console.error(`[VT-PROXY] Error:`, error.message);
        res.writeHead(500);
        res.end(JSON.stringify({ success: false, error: error.message }));
    }
});

server.listen(PORT, () => {
    console.log(`\n🔒 VT Proxy running on port ${PORT}`);
    console.log(`📡 API Key: ${getApiKey() ? '✅ Configured' : '❌ Missing'}`);
    console.log(`\n🔗 Endpoints:`);
    console.log(`   GET /health          - Check proxy status`);
    console.log(`   GET /ip?ip=8.8.8.8   - IP reputation`);
    console.log(`   GET /url?url=...     - URL reputation`);
    console.log(`   GET /domain?domain=  - Domain reputation`);
    console.log(`\n   Press Ctrl+C to stop.\n`);
});
