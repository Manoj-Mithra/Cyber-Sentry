const chokidar = require('chokidar');
const fs = require('fs');
const { execFile } = require('child_process');
const vtService = require('./virusTotalService');

// Best-effort Windows firewall block for an attacker IP. No-ops on non-Windows.
function blockIpWindows(ip) {
	return new Promise((resolve) => {
		try {
			if (process.platform !== 'win32') return resolve();
			const base = ['advfirewall', 'firewall', 'add', 'rule'];
			const nameIn = `CyberSentry-Block-${ip}-in`;
			const nameOut = `CyberSentry-Block-${ip}-out`;
			const argsIn = [...base, `name=${nameIn}`, 'dir=in', 'action=block', `remoteip=${ip}`];
			const argsOut = [...base, `name=${nameOut}`, 'dir=out', 'action=block', `remoteip=${ip}`];
			execFile('netsh', argsIn, { windowsHide: true }, () => {
				execFile('netsh', argsOut, { windowsHide: true }, () => resolve());
			});
		} catch (_) { resolve(); }
	});
}

// Feature toggles to safely disable recent additions
const ENABLE_CONTAINMENT = String(process.env.ENABLE_CONTAINMENT || 'false').toLowerCase() === 'true';
const ENABLE_HEURISTICS = String(process.env.ENABLE_HEURISTICS || 'false').toLowerCase() === 'true';
const ENABLE_VT_ENRICHMENT = String(process.env.ENABLE_VT_ENRICHMENT || 'true').toLowerCase() === 'true';

// Simple per-source IP scoring state (in-memory)
const ipState = new Map(); // ip -> { confidence: number, lastAt: number, lastFailAt?: number }

function decayAndBump(ip, baseDelta, cap) {
	if (!ENABLE_HEURISTICS) return undefined;
	const now = Date.now();
	const st = ipState.get(ip) || { confidence: 0, lastAt: now };
	const elapsed = now - (st.lastAt || now);
	const decaySteps = Math.floor(elapsed / (10 * 60 * 1000));
	if (decaySteps > 0) st.confidence = Math.max(0, st.confidence - decaySteps * 10);
	st.confidence = Math.min(cap, st.confidence + baseDelta);
	st.lastAt = now;
	ipState.set(ip, st);
	return st.confidence;
}

class HoneypotMonitor {
	constructor(logPath, io, honeypotId = 'honeypot-1') {
		this.logPath = logPath;
		this.io = io;
		this.honeypotId = honeypotId;
		this.lastSize = 0;
	}

	start() {
		const watcher = chokidar.watch(this.logPath, {
			ignoreInitial: true,
			awaitWriteFinish: { stabilityThreshold: 200, pollInterval: 50 },
			persistent: true,
			usePolling: true,
			interval: 500,
		});
		watcher.on('change', (path) => this.handleLogChange(path));
		try {
			const stats = fs.statSync(this.logPath);
			this.lastSize = stats.size;
		} catch (_) { }
		console.log(`Monitoring honeypot logs at: ${this.logPath}`);
	}

	handleLogChange(filePath) {
		const stats = fs.statSync(filePath);
		if (stats.size > this.lastSize) {
			const newData = this.readNewData(filePath, this.lastSize, stats.size);
			this.processLogEntries(newData);
			this.lastSize = stats.size;
		}
	}

	readNewData(filePath, start, end) {
		const buffer = Buffer.alloc(end - start);
		const fd = fs.openSync(filePath, 'r');
		fs.readSync(fd, buffer, 0, buffer.length, start);
		fs.closeSync(fd);
		return buffer.toString('utf8');
	}

	processLogEntries(data) {
		data.split('\n').forEach(line => {
			if (!line.trim()) return;
			try {
				const event = JSON.parse(line);
				this.analyzeEvent(event);
			} catch (_) { }
		});
	}

	analyzeEvent(event) {
		// Try to get real IP from TCP proxy mapping (fallback to Docker IP)
		const resolveRealIp = (dockerIp) => {
			if (global.getRealIp) {
				const realIp = global.getRealIp(this.honeypotId);
				if (realIp) return realIp;
			}
			return dockerIp;
		};

		switch (event.eventid) {
			case 'cowrie.session.connect': {
				const realSrcIp = resolveRealIp(event.src_ip);
				console.log(`[HP:${this.honeypotId}] connect from`, realSrcIp, event.src_ip !== realSrcIp ? `(Docker: ${event.src_ip})` : '');
				this.io.emit('attack:start', {
					src_ip: realSrcIp,
					timestamp: event.timestamp,
					honeypotId: this.honeypotId
				});
				this.io.emit('alert:new', { text: `Connection from ${realSrcIp} → ${this.honeypotId}`, level: 'info' });
				// Draw an attack line from attacker to the specific honeypot being accessed
				this.io.emit('graph:command', { action: 'draw-line', from: 'attacker', to: this.honeypotId, color: 'hsl(var(--cyber-danger))' });
				// Live terminal notification (use fields expected by frontend)
				this.io.emit('terminal:live', { output: `ssh connection from ${realSrcIp} → ${this.honeypotId}` });
				// Threat intel: record source IP immediately
				this.io.emit('threat-intel:update', { property: 'sourceIp', value: realSrcIp });

				// Store source IP in attack context for LLM analysis
				if (global.attackContext) {
					global.attackContext.sourceIp = realSrcIp;
					global.attackContext.commands = []; // Reset commands for new session
				}

				// Heuristic: initial confidence floor 20 on first contact
				const c1 = decayAndBump(realSrcIp, 20, 95);
				if (c1 !== undefined) this.io.emit('threat-intel:update', { property: 'confidence', value: c1 });

				// VirusTotal IP reputation enrichment (async, non-blocking)
				if (ENABLE_VT_ENRICHMENT) {
					vtService.getIpReputation(realSrcIp).then(vtData => {
						if (vtData && !vtData.error) {
							console.log(`[VT] IP ${realSrcIp}: ${vtData.malicious} malicious, ${vtData.suspicious} suspicious`);
							this.io.emit('threat-intel:update', { property: 'vtReputation', value: vtData });
							// Add alert if IP has malicious detections
							if (vtData.malicious > 0) {
								this.io.emit('alert:new', {
									text: `VirusTotal: ${realSrcIp} flagged by ${vtData.malicious} engines`,
									level: 'warning'
								});
							}
						}
					}).catch(err => console.error('[VT] IP enrichment error:', err.message));
				}
				break;
			}
			case 'cowrie.login.failed': {
				const failIp = resolveRealIp(event.src_ip);
				console.log(`[HP:${this.honeypotId}] login failed`, failIp, event.username);
				// Reflect failed logins as alerts and graph pulses
				this.io.emit('alert:new', {
					text: `Failed SSH login from ${failIp} as ${event.username || 'unknown'}`,
					level: 'warning'
				});
				this.io.emit('graph:command', { action: 'pulse-node', id: this.honeypotId });
				// Mark a single shared attacker node; update its name to latest src_ip
				this.io.emit('graph:command', { action: 'add-node', id: 'attacker', name: failIp, type: 'attacker' });
				// Keep visual line while the attacker is attempting; then sever shortly after
				this.io.emit('graph:command', { action: 'draw-line', from: 'attacker', to: this.honeypotId, color: '#ff3e3e' });
				setTimeout(() => this.io.emit('graph:command', { action: 'connection-severed', from: 'attacker', to: this.honeypotId }), 2000);
				// Live terminal permission denied line
				this.io.emit('terminal:live', { output: `Permission denied for ${event.username || 'unknown'} from ${failIp}` });
				// If cowrie provided the attempted password, display it
				if (event.password) {
					this.io.emit('terminal:live', { output: `Attempted credential → ${event.username || 'unknown'} / '${event.password}'` });
				}
				// Threat intel: mark tactic and raise confidence slightly on repeated failures
				this.io.emit('threat-intel:update', { property: 'tactic', value: 'T1110 - SSH Brute Force' });
				// Heuristic: +10 per failure (cap 70); if rapid (≤5s since last), add +15 extra
				if (ENABLE_HEURISTICS) {
					const now = Date.now();
					const st = ipState.get(failIp) || { lastFailAt: 0 };
					const rapid = now - (st.lastFailAt || 0) <= 5000;
					let bump = 10 + (rapid ? 15 : 0);
					const c2 = decayAndBump(failIp, bump, 70);
					st.lastFailAt = now; ipState.set(failIp, { ...(ipState.get(failIp) || {}), ...st, lastAt: now, confidence: c2 });
					if (c2 !== undefined) this.io.emit('threat-intel:update', { property: 'confidence', value: c2 });
				}
				break;
			}
			case 'cowrie.login.success': {
				const successIp = resolveRealIp(event.src_ip);
				console.log(`[HP:${this.honeypotId}] login success`, successIp, event.username);
				this.io.emit('attack:login', {
					src_ip: successIp,
					username: event.username,
					timestamp: event.timestamp,
					honeypotId: this.honeypotId
				});
				// Immediately trigger containment to block the attacker
				this.io.emit('alert:new', {
					text: `CRITICAL: Attacker ${successIp} contained upon login to ${this.honeypotId}`,
					level: 'critical'
				});
				// Inform threat intel panel
				this.io.emit('threat-intel:update', { status: 'Contained', sourceIp: successIp });
				// Heuristic: jump confidence to 95 on success
				const c3 = decayAndBump(successIp, 95, 95);
				if (c3 !== undefined) this.io.emit('threat-intel:update', { property: 'confidence', value: c3 });
				// Mark attacker contained (visual ring only)
				this.io.emit('graph:command', { action: 'contain-attacker', nodeId: 'attacker' });
				// Send terminal message to dashboard
				this.io.emit('terminal:live', { output: 'Interactive session established. Monitoring active.' });
				// Optional: actively block attacker IP at OS firewall (Windows only)
				if (String(process.env.ENABLE_ACTIVE_BLOCK || 'false').toLowerCase() === 'true') {
					blockIpWindows(successIp).catch(() => { });
					this.io.emit('alert:new', { text: `Active block applied to ${successIp}`, level: 'success' });
				}
				break;
			}
			case 'cowrie.command.input': {
				const cmdIp = resolveRealIp(event.src_ip);
				this.io.emit('attack:command', {
					src_ip: cmdIp,
					command: event.input,
					timestamp: event.timestamp,
					honeypotId: this.honeypotId
				});
				// Stream the attacker's typed command to the live terminal
				this.io.emit('terminal:live', { input: event.input });

				// Store command in attack context for LLM analysis
				if (global.addAttackContext && typeof event.input === 'string') {
					global.addAttackContext(event.input);
				}

				// Reinforce that the attacker is contained
				this.io.emit('alert:new', { text: `Blocked command from ${cmdIp}: ${event.input}`, level: 'warning' });
				// Threat intel: technique inference for reconnaissance
				if (typeof event.input === 'string') {
					const cmd = event.input.toLowerCase();
					if (/(nmap|masscan)/.test(cmd)) this.io.emit('threat-intel:update', { property: 'technique', value: 'Discovery/Network Scanning' });
					else if (/(wget|curl|ftp|http)/.test(cmd)) this.io.emit('threat-intel:update', { property: 'technique', value: 'Command and Control' });
					// Heuristic: +10 on suspicious commands (cap 90)
					if (ENABLE_HEURISTICS && /(nmap|masscan|wget|curl|ftp|http)/.test(cmd)) {
						const c4 = decayAndBump(cmdIp, 10, 90);
						if (c4 !== undefined) this.io.emit('threat-intel:update', { property: 'confidence', value: c4 });
					}

					// VirusTotal URL/domain enrichment for C2 infrastructure
					if (ENABLE_VT_ENRICHMENT && /(wget|curl|http|ftp)/.test(cmd)) {
						console.log(`[VT-DEBUG] Command contains URL indicators: ${event.input}`);
						const { urls, domains } = vtService.extractUrlsAndDomains(event.input);
						console.log(`[VT-DEBUG] Extracted URLs: ${JSON.stringify(urls)}, Domains: ${JSON.stringify(domains)}`);

						// Lookup first URL found
						if (urls.length > 0) {
							console.log(`[VT-DEBUG] Looking up URL: ${urls[0]}`);
							// Emit analyzing status
							this.io.emit('threat-intel:update', { property: 'vtStatus', value: 'analyzing' });
							this.io.emit('threat-intel:update', { property: 'vtStatusMessage', value: `Analyzing URL: ${urls[0].substring(0, 40)}...` });

							vtService.getUrlReputation(urls[0]).then(vtData => {
								if (vtData && !vtData.error) {
									console.log(`[VT] URL ${urls[0]}: ${vtData.malicious} malicious, reputation: ${vtData.reputation}`);
									this.io.emit('threat-intel:update', { property: 'vtStatus', value: 'complete' });
									this.io.emit('threat-intel:update', { property: 'vtUrlReputation', value: vtData });

									// Trigger LLM analysis with VT data
									if (global.analyzeAttackWithLLM) {
										const alertText = vtData.malicious > 0
											? `Malicious URL detected: ${urls[0]}`
											: `URL analyzed: ${urls[0]}`;
										global.analyzeAttackWithLLM(alertText, vtData).then(analysis => {
											if (analysis) {
												console.log('[LLM] AI Analysis:', analysis);
												this.io.emit('ai:analysis', {
													text: analysis,
													timestamp: new Date().toISOString(),
													type: 'threat_assessment'
												});
											}
										});
									}

									if (vtData.malicious > 0) {
										this.io.emit('alert:new', {
											text: `VirusTotal: Malicious URL detected (${vtData.malicious} engines)`,
											level: 'critical'
										});
									}
								} else {
									console.log(`[VT-DEBUG] URL lookup returned: ${JSON.stringify(vtData)}`);
									this.io.emit('threat-intel:update', { property: 'vtStatus', value: 'error' });
									this.io.emit('threat-intel:update', { property: 'vtStatusMessage', value: 'URL not in VT database' });
								}
							}).catch((err) => {
								console.error(`[VT] URL lookup error: ${err.message}`);
								this.io.emit('threat-intel:update', { property: 'vtStatus', value: 'error' });
								this.io.emit('threat-intel:update', { property: 'vtStatusMessage', value: `Error: ${err.message}` });
							});
						}
						// Lookup first domain found (if no URL)
						else if (domains.length > 0) {
							vtService.getDomainReputation(domains[0]).then(vtData => {
								if (vtData && !vtData.error) {
									console.log(`[VT] Domain ${domains[0]}: ${vtData.malicious} malicious`);
									this.io.emit('threat-intel:update', { property: 'vtUrlReputation', value: vtData });
									if (vtData.malicious > 0) {
										this.io.emit('alert:new', {
											text: `VirusTotal: Suspicious domain ${domains[0]}`,
											level: 'warning'
										});
									}
								}
							}).catch(() => { });
						}
					}
					if (ENABLE_CONTAINMENT && /(cat\s+.*\/etc\/passwd|cat\s+.*passwords?\.txt)/.test(cmd)) {
						this.io.emit('alert:new', { text: `CRITICAL: Sensitive file access attempt by ${cmdIp}. Containing attacker.`, level: 'critical' });
						this.io.emit('graph:command', { action: 'contain-attacker', nodeId: 'attacker' });
						this.io.emit('graph:command', { action: 'connection-severed', from: 'attacker', to: this.honeypotId });
						this.io.emit('terminal:live', { output: 'Session terminated by defense due to sensitive file access.' });
						// Optional host-level block
						if (String(process.env.ENABLE_ACTIVE_BLOCK || 'false').toLowerCase() === 'true') {
							blockIpWindows(cmdIp).catch(() => { });
							this.io.emit('alert:new', { text: `Active block applied to ${cmdIp}`, level: 'success' });
						}
					}
				}
				break;
			}
			case 'cowrie.session.closed': {
				const exitIp = resolveRealIp(event.src_ip);
				console.log(`[HP:${this.honeypotId}] session closed`, exitIp);

				// 1. Terminal Indication
				this.io.emit('terminal:live', { output: `[System] Connection closed. Session terminated for ${exitIp}.` });

				// 2. Visual Indication (Sever line)
				this.io.emit('graph:command', { action: 'connection-severed', from: 'attacker', to: this.honeypotId });

				// 3. Alert
				this.io.emit('alert:new', { text: `Attacker ${exitIp} disconnected.`, level: 'success' });

				break;
			}
		}
	}
}

module.exports = HoneypotMonitor;


