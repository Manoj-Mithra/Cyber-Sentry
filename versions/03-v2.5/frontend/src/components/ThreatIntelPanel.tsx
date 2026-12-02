import { motion } from 'framer-motion';
import { useEffect } from 'react';
import { useNetworkStore } from '@/store/networkStore';
import { Globe, Target, TrendingUp, Shield, AlertTriangle, MapPin, Loader2, Search } from 'lucide-react';

export const ThreatIntelPanel = () => {
  const store = useNetworkStore();
  const intel = useNetworkStore(s => s.threatIntel);

  // Subscribe handlers to update global store (panel renders from store)
  useEffect(() => {
    (window as any).handleThreatIntelUpdate = (data: any) => {
      store.updateThreatIntel({ [data.property]: data.value, ...(data.confidence !== undefined ? { confidence: data.confidence } : {}) } as any);
    };
    (window as any).handleAttackStart = (data: any) => {
      store.updateThreatIntel({ sourceIp: data.src_ip } as any);
    };
    const w = window as any;
    if (w.__threatIntelBuffer && Array.isArray(w.__threatIntelBuffer)) {
      w.__threatIntelBuffer.forEach((evt: any) => (window as any).handleThreatIntelUpdate(evt));
      w.__threatIntelBuffer = [];
    }
    return () => { delete (window as any).handleThreatIntelUpdate; };
  }, [store]);

  const confidenceColor = (confidence: number = 0) => {
    if (confidence >= 80) return 'text-cyber-danger';
    if (confidence >= 60) return 'text-cyber-secondary';
    if (confidence >= 40) return 'text-cyber-accent';
    return 'text-muted-foreground';
  };

  const confidenceBar = (confidence: number = 0) => {
    if (confidence >= 80) return 'bg-cyber-danger';
    if (confidence >= 60) return 'bg-cyber-secondary';
    if (confidence >= 40) return 'bg-cyber-accent';
    return 'bg-muted';
  };

  const vtRepColor = (malicious: number, suspicious: number) => {
    if (malicious > 5) return 'text-cyber-danger';
    if (malicious > 0 || suspicious > 3) return 'text-cyber-secondary';
    return 'text-green-400';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-panel p-4 h-full"
    >
      <div className="flex items-center gap-2 mb-4 pb-2 border-b border-cyber-accent/20">
        <Target className="w-5 h-5 text-cyber-danger animate-pulse-danger" />
        <h3 className="font-header text-sm text-cyber-accent">Threat Intelligence</h3>
      </div>

      <div className="space-y-4">
        {/* Source IP */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-cyber-accent" />
            <span className="text-xs font-medium text-muted-foreground">Source IP</span>
          </div>
          {intel.sourceIp ? (
            <div className="glass-panel p-2">
              <p className="font-mono text-sm text-cyber-danger">
                {intel.sourceIp}
              </p>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">No active threats detected</p>
          )}
        </div>

        {/* VT Analysis Status - Always visible when attack is active */}
        {intel.sourceIp && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="space-y-2"
          >
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-cyber-accent" />
              <span className="text-xs font-medium text-muted-foreground">VirusTotal Analysis</span>
            </div>
            <div className="glass-panel p-2">
              {intel.vtStatus === 'analyzing' ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 text-cyber-accent animate-spin" />
                  <span className="text-xs text-cyber-accent">
                    {intel.vtStatusMessage || 'Analyzing threat data...'}
                  </span>
                </div>
              ) : intel.vtStatus === 'error' ? (
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-cyber-secondary" />
                  <span className="text-xs text-cyber-secondary">
                    {intel.vtStatusMessage || 'Analysis failed'}
                  </span>
                </div>
              ) : intel.vtUrlReputation || intel.vtReputation ? (
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-green-400" />
                  <span className="text-xs text-green-400">Analysis complete</span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 text-muted-foreground animate-spin" />
                  <span className="text-xs text-muted-foreground">
                    Waiting for URL/domain in commands...
                  </span>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* VirusTotal IP Reputation */}
        {intel.vtReputation && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="space-y-2"
          >
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-cyber-accent" />
              <span className="text-xs font-medium text-muted-foreground">VirusTotal Reputation</span>
            </div>
            <div className="glass-panel p-2 space-y-2">
              {/* Detection Stats */}
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Detections</span>
                <span className={`text-xs font-mono ${vtRepColor(intel.vtReputation.malicious, intel.vtReputation.suspicious)}`}>
                  {intel.vtReputation.malicious > 0 ? (
                    <>{intel.vtReputation.malicious} malicious</>
                  ) : intel.vtReputation.suspicious > 0 ? (
                    <>{intel.vtReputation.suspicious} suspicious</>
                  ) : (
                    <>Clean</>
                  )}
                </span>
              </div>
              {/* Country & ASN */}
              {(intel.vtReputation.country || intel.vtReputation.asOwner) && (
                <div className="flex items-center gap-2 text-xs">
                  <MapPin className="w-3 h-3 text-muted-foreground" />
                  <span className="text-muted-foreground">
                    {intel.vtReputation.country && <span className="text-foreground">{intel.vtReputation.country}</span>}
                    {intel.vtReputation.asOwner && (
                      <span className="ml-1 text-muted-foreground">({intel.vtReputation.asOwner})</span>
                    )}
                  </span>
                </div>
              )}
              {/* Tags */}
              {intel.vtReputation.tags && intel.vtReputation.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {intel.vtReputation.tags.slice(0, 4).map((tag, i) => (
                    <span key={i} className="px-1.5 py-0.5 text-[10px] bg-cyber-accent/20 text-cyber-accent rounded">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* VirusTotal URL/Domain Reputation */}
        {intel.vtUrlReputation && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="space-y-2"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-cyber-secondary" />
              <span className="text-xs font-medium text-muted-foreground">External Infrastructure</span>
            </div>
            <div className="glass-panel p-2 space-y-2">
              <p className="font-mono text-xs text-cyber-secondary truncate">
                {intel.vtUrlReputation.url || intel.vtUrlReputation.domain}
              </p>

              {/* Detection Stats */}
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Detections</span>
                <span className={`text-xs font-mono ${vtRepColor(intel.vtUrlReputation.malicious, intel.vtUrlReputation.suspicious)}`}>
                  {intel.vtUrlReputation.malicious > 0 ? (
                    <>{intel.vtUrlReputation.malicious} engines</>
                  ) : (
                    <>Clean</>
                  )}
                </span>
              </div>

              {/* Reputation Score */}
              {intel.vtUrlReputation.reputation !== undefined && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Reputation</span>
                  <span className={`text-xs font-mono ${intel.vtUrlReputation.reputation < 0 ? 'text-cyber-danger' : intel.vtUrlReputation.reputation > 0 ? 'text-green-400' : 'text-muted-foreground'}`}>
                    {intel.vtUrlReputation.reputation}
                  </span>
                </div>
              )}

              {/* Malware Classification */}
              {intel.vtUrlReputation.malwareClassification && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Classification</span>
                  <span className="text-xs font-mono text-cyber-danger">
                    {intel.vtUrlReputation.malwareClassification}
                  </span>
                </div>
              )}

              {/* Threat Family */}
              {intel.vtUrlReputation.threatFamily && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Threat Family</span>
                  <span className="text-xs font-mono text-cyber-secondary">
                    {intel.vtUrlReputation.threatFamily}
                  </span>
                </div>
              )}

              {/* Threat Names */}
              {intel.vtUrlReputation.threatNames && intel.vtUrlReputation.threatNames.length > 0 && (
                <div className="mt-1">
                  <span className="text-xs text-muted-foreground block mb-1">Known Threats</span>
                  <div className="flex flex-wrap gap-1">
                    {intel.vtUrlReputation.threatNames.slice(0, 3).map((name, i) => (
                      <span key={i} className="px-1.5 py-0.5 text-[10px] bg-cyber-danger/20 text-cyber-danger rounded">
                        {name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Categories */}
              {intel.vtUrlReputation.categories && intel.vtUrlReputation.categories.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {intel.vtUrlReputation.categories.slice(0, 3).map((cat, i) => (
                    <span key={i} className="px-1.5 py-0.5 text-[10px] bg-cyber-secondary/20 text-cyber-secondary rounded">
                      {cat}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* Tactic & Technique */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-cyber-accent" />
            <span className="text-xs font-medium text-muted-foreground">Attack Vector</span>
          </div>
          {intel.tactic || intel.technique ? (
            <div className="glass-panel p-2 space-y-1">
              {intel.tactic && (
                <p className="text-sm text-foreground">
                  <span className="text-cyber-accent">Tactic:</span> {intel.tactic}
                </p>
              )}
              {intel.technique && (
                <p className="text-sm text-foreground">
                  <span className="text-cyber-accent">Technique:</span> {intel.technique}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">No attack vectors identified</p>
          )}
        </div>

        {/* Confidence Score */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-cyber-accent" />
            <span className="text-xs font-medium text-muted-foreground">Confidence</span>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className={`text-sm font-mono ${confidenceColor(intel.confidence)}`}>
                {intel.confidence || 0}%
              </span>
              <span className="text-xs text-muted-foreground">
                {intel.confidence && intel.confidence >= 80
                  ? 'HIGH'
                  : intel.confidence && intel.confidence >= 60
                    ? 'MEDIUM'
                    : intel.confidence && intel.confidence >= 40
                      ? 'LOW'
                      : 'UNKNOWN'
                }
              </span>
            </div>
            <div className="w-full bg-glass-border rounded-full h-2">
              <div
                className={`h-2 rounded-full transition-all duration-500 ${confidenceBar(intel.confidence)}`}
                style={{ width: `${intel.confidence || 0}%` }}
              />
            </div>
          </div>
        </div>

        {/* MITRE ATT&CK Framework Reference */}
        {intel.tactic && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-panel p-3 border border-cyber-accent/30"
          >
            <div className="text-xs text-cyber-accent font-medium mb-1">
              MITRE ATT&CK Framework
            </div>
            <div className="text-xs text-muted-foreground">
              Reference available for detailed analysis
            </div>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
};