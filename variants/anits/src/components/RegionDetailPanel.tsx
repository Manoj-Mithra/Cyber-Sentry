
import React from 'react';
import { CloudRegion } from '@/lib/globeData';
import { Shield, AlertTriangle, Cloud, Server, WifiOff } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

interface RegionDetailPanelProps {
    region: CloudRegion | null;
    onClose: () => void;
}

const RegionDetailPanel: React.FC<RegionDetailPanelProps> = ({ region, onClose }) => {
    if (!region) {
        return (
            <div className="h-full flex items-center justify-center text-muted-foreground p-6 text-center border-l border-white/10 bg-black/40 backdrop-blur-sm">
                <div>
                    <Cloud className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>Select a region on the globe to view details</p>
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col bg-black/80 backdrop-blur-md border-l border-white/10 w-80 absolute top-0 right-0 bottom-0 z-50 shadow-2xl transition-transform duration-300">
            <div className="p-4 border-b border-white/10 flex justify-between items-start">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <Cloud className="w-4 h-4 text-cyan-400" />
                        <span className="text-xs font-mono text-cyan-400 uppercase tracking-wider">{region.provider}</span>
                    </div>
                    <h2 className="text-xl font-bold text-white">{region.name}</h2>
                    <p className="text-xs text-muted-foreground font-mono mt-1">{region.id}</p>
                </div>
                <button onClick={onClose} className="text-muted-foreground hover:text-white transition-colors">
                    ✕
                </button>
            </div>

            <ScrollArea className="flex-1 p-4">
                <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                    <Server className="w-4 h-4" />
                    Deployed Honeypots
                </h3>

                <div className="space-y-3">
                    {region.honeypots.map((hp) => (
                        <div key={hp.id} className="bg-white/5 border border-white/10 rounded-lg p-3 hover:bg-white/10 transition-colors">
                            <div className="flex justify-between items-start mb-2">
                                <span className="font-medium text-sm text-white">{hp.name}</span>
                                {hp.status === 'safe' && <Shield className="w-4 h-4 text-green-400" />}
                                {hp.status === 'compromised' && <AlertTriangle className="w-4 h-4 text-red-400 animate-pulse" />}
                                {hp.status === 'offline' && <WifiOff className="w-4 h-4 text-gray-500" />}
                            </div>

                            <div className="flex justify-between items-center text-xs">
                                <span className={`px-2 py-0.5 rounded-full border ${hp.status === 'safe' ? 'border-green-500/30 bg-green-500/10 text-green-400' :
                                    hp.status === 'compromised' ? 'border-red-500/30 bg-red-500/10 text-red-400' :
                                        'border-gray-500/30 bg-gray-500/10 text-gray-400'
                                    }`}>
                                    {hp.status.toUpperCase()}
                                </span>

                                <span className="text-muted-foreground">
                                    {hp.attacks.toLocaleString()} attacks
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            </ScrollArea>
        </div>
    );
};

export default RegionDetailPanel;
