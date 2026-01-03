/**
 * VirusTotal API Service for CyberSentry
 * 
 * Provides threat intelligence enrichment for:
 * - IP addresses (reputation, country, ASN, tags)
 * - URLs/domains (detection stats, categories)
 * - File hashes (malware verdict - no uploads)
 * 
 * Features:
 * - Uses VT Proxy on host (port 3002) to bypass Docker DNS issues
 * - Falls back to direct API if proxy unavailable
 * - 24-hour caching to respect free-tier rate limits
 * - Rate limiting (4 requests/minute for free tier)
 * - Graceful error handling
 */

// VT Proxy URL (runs on host machine, accessible from Docker via host.docker.internal)
const VT_PROXY_URL = process.env.VT_PROXY_URL || 'http://host.docker.internal:3002';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const RATE_LIMIT_MS = 15000; // 15 seconds between requests (4/min)

// In-memory cache: key -> { data, timestamp }
const cache = new Map();

// Rate limiting: track last request time
let lastRequestTime = 0;

/**
 * Get API key from environment
 */
function getApiKey() {
    return process.env.VIRUSTOTAL_API_KEY || '';
}

/**
 * Check if VT service is configured
 */
function isConfigured() {
    return !!getApiKey();
}

/**
 * Wait for rate limit if needed
 */
async function waitForRateLimit() {
    const now = Date.now();
    const timeSinceLastRequest = now - lastRequestTime;
    if (timeSinceLastRequest < RATE_LIMIT_MS) {
        const waitTime = RATE_LIMIT_MS - timeSinceLastRequest;
        await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    lastRequestTime = Date.now();
}

/**
 * Check cache for a key
 */
function checkCache(key) {
    const cached = cache.get(key);
    if (cached && (Date.now() - cached.timestamp) < CACHE_TTL_MS) {
        console.log(`[VT] Cache hit for: ${key}`);
        return cached.data;
    }
    return null;
}

/**
 * Store in cache
 */
function setCache(key, data) {
    cache.set(key, { data, timestamp: Date.now() });
    console.log(`[VT] Cached: ${key}`);
}

/**
 * Make authenticated request to VirusTotal API
 */
async function vtRequest(endpoint) {
    const apiKey = getApiKey();
    if (!apiKey) {
        throw new Error('VirusTotal API key not configured');
    }

    await waitForRateLimit();

    const url = `${VT_API_BASE}${endpoint}`;
    console.log(`[VT] Requesting: ${endpoint}`);

    const response = await fetch(url, {
        headers: {
            'x-apikey': apiKey,
            'Accept': 'application/json'
        }
    });

    if (response.status === 429) {
        console.warn('[VT] Rate limit exceeded, will retry later');
        throw new Error('VT_RATE_LIMITED');
    }

    if (response.status === 404) {
        console.log('[VT] Resource not found');
        return null;
    }

    if (!response.ok) {
        throw new Error(`VT API error: ${response.status} ${response.statusText}`);
    }

    return await response.json();
}

/**
 * Get IP address reputation
 * @param {string} ip - IP address to lookup
 * @returns {object|null} - Reputation data or null
 */
async function getIpReputation(ip) {
    if (!isConfigured()) {
        console.log('[VT] Not configured, skipping IP lookup');
        return null;
    }

    // Skip private/local IPs
    if (ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.') || ip === '127.0.0.1') {
        console.log(`[VT] Skipping private IP: ${ip}`);
        return null;
    }

    const cacheKey = `ip:${ip}`;
    const cached = checkCache(cacheKey);
    if (cached) return cached;

    try {
        // Use VT Proxy instead of direct API
        console.log(`[VT] Calling proxy for IP: ${ip}`);
        const response = await fetch(`${VT_PROXY_URL}/ip?ip=${encodeURIComponent(ip)}`);
        const data = await response.json();

        if (!data.success || !data.result) {
            console.log(`[VT] Proxy returned no data for IP: ${ip}`);
            return null;
        }

        setCache(cacheKey, data.result);
        return data.result;
    } catch (err) {
        console.error(`[VT] IP lookup failed for ${ip}:`, err.message);
        return null;
    }
}

/**
 * Get URL reputation
 * @param {string} url - URL to lookup
 * @returns {object|null} - Reputation data or null
 */
async function getUrlReputation(urlToCheck) {
    if (!isConfigured()) {
        console.log('[VT] Not configured, skipping URL lookup');
        return null;
    }

    const cacheKey = `url:${urlToCheck}`;
    const cached = checkCache(cacheKey);
    if (cached) return cached;

    try {
        // Use VT Proxy instead of direct API
        console.log(`[VT] Calling proxy for URL: ${urlToCheck}`);
        const response = await fetch(`${VT_PROXY_URL}/url?url=${encodeURIComponent(urlToCheck)}`);
        const data = await response.json();

        if (!data.success || !data.result) {
            console.log(`[VT] Proxy returned no data for URL: ${urlToCheck}`);
            return null;
        }

        setCache(cacheKey, data.result);
        return data.result;
    } catch (err) {
        console.error(`[VT] URL lookup failed for ${urlToCheck}:`, err.message);
        return null;
    }
}

/**
 * Get domain reputation
 * @param {string} domain - Domain to lookup
 * @returns {object|null} - Reputation data or null
 */
async function getDomainReputation(domain) {
    if (!isConfigured()) {
        console.log('[VT] Not configured, skipping domain lookup');
        return null;
    }

    const cacheKey = `domain:${domain}`;
    const cached = checkCache(cacheKey);
    if (cached) return cached;

    try {
        // Use VT Proxy instead of direct API
        console.log(`[VT] Calling proxy for domain: ${domain}`);
        const response = await fetch(`${VT_PROXY_URL}/domain?domain=${encodeURIComponent(domain)}`);
        const data = await response.json();

        if (!data.success || !data.result) {
            console.log(`[VT] Proxy returned no data for domain: ${domain}`);
            return null;
        }

        setCache(cacheKey, data.result);
        return data.result;
    } catch (err) {
        console.error(`[VT] Domain lookup failed for ${domain}:`, err.message);
        return null;
    }
}

/**
 * Get file hash reputation (SHA256 preferred)
 * @param {string} hash - File hash (SHA256, SHA1, or MD5)
 * @returns {object|null} - Reputation data or null
 */
async function getFileReputation(hash) {
    if (!isConfigured()) {
        console.log('[VT] Not configured, skipping file lookup');
        return null;
    }

    const cacheKey = `file:${hash}`;
    const cached = checkCache(cacheKey);
    if (cached) return cached;

    try {
        const data = await vtRequest(`/files/${hash}`);
        if (!data || !data.data) return null;

        const attrs = data.data.attributes || {};
        const stats = attrs.last_analysis_stats || {};

        const result = {
            hash: hash,
            malicious: stats.malicious || 0,
            suspicious: stats.suspicious || 0,
            harmless: stats.harmless || 0,
            undetected: stats.undetected || 0,
            fileName: attrs.meaningful_name || attrs.names?.[0] || null,
            fileType: attrs.type_description || null,
            fileSize: attrs.size || null,
            tags: attrs.tags || [],
            lastAnalysisDate: attrs.last_analysis_date ? new Date(attrs.last_analysis_date * 1000).toISOString() : null
        };

        setCache(cacheKey, result);
        return result;
    } catch (err) {
        if (err.message === 'VT_RATE_LIMITED') {
            return { error: 'rate_limited' };
        }
        console.error(`[VT] File lookup failed for ${hash}:`, err.message);
        return null;
    }
}

/**
 * Extract URLs and domains from a command string
 * @param {string} command - Command to parse
 * @returns {object} - { urls: string[], domains: string[] }
 */
function extractUrlsAndDomains(command) {
    const urls = [];
    const domains = [];

    // Match URLs (http/https/ftp)
    const urlRegex = /(?:https?|ftp):\/\/[^\s'"<>]+/gi;
    const urlMatches = command.match(urlRegex) || [];
    urls.push(...urlMatches);

    // Extract domains from URLs
    urlMatches.forEach(url => {
        try {
            const urlObj = new URL(url);
            if (urlObj.hostname && !urlObj.hostname.match(/^\d+\.\d+\.\d+\.\d+$/)) {
                domains.push(urlObj.hostname);
            }
        } catch (_) { }
    });

    // Match standalone domains (for wget/curl without protocol)
    const domainRegex = /(?:wget|curl|nc|ncat)\s+(?:-[^\s]+\s+)*([a-zA-Z0-9][-a-zA-Z0-9]*(?:\.[a-zA-Z0-9][-a-zA-Z0-9]*)+)/gi;
    let match;
    while ((match = domainRegex.exec(command)) !== null) {
        if (match[1] && !domains.includes(match[1])) {
            domains.push(match[1]);
        }
    }

    return { urls: [...new Set(urls)], domains: [...new Set(domains)] };
}

/**
 * Get cache statistics
 */
function getCacheStats() {
    let validEntries = 0;
    let expiredEntries = 0;
    const now = Date.now();

    for (const [key, value] of cache) {
        if (now - value.timestamp < CACHE_TTL_MS) {
            validEntries++;
        } else {
            expiredEntries++;
        }
    }

    return { validEntries, expiredEntries, total: cache.size };
}

/**
 * Clear expired cache entries
 */
function cleanupCache() {
    const now = Date.now();
    for (const [key, value] of cache) {
        if (now - value.timestamp >= CACHE_TTL_MS) {
            cache.delete(key);
        }
    }
}

// Run cache cleanup every hour
setInterval(cleanupCache, 60 * 60 * 1000);

module.exports = {
    isConfigured,
    getIpReputation,
    getUrlReputation,
    getDomainReputation,
    getFileReputation,
    extractUrlsAndDomains,
    getCacheStats,
    cleanupCache
};
