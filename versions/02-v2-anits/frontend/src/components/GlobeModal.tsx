
import React, { useState } from 'react';
import { Dialog, DialogContent, DialogTrigger, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import GlobeVisualization from './GlobeVisualization';
import RegionDetailPanel from './RegionDetailPanel';
import { CloudRegion } from '@/lib/globeData';
import { Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface GlobeModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

const GlobeModal: React.FC<GlobeModalProps> = ({ open, onOpenChange }) => {
    const [selectedRegion, setSelectedRegion] = useState<CloudRegion | null>(null);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-[90vw] w-[1400px] h-[85vh] p-0 bg-black/95 border-cyber-primary/20 overflow-hidden flex">
                <DialogTitle className="sr-only">Global Threat Map Visualization</DialogTitle>
                <DialogDescription className="sr-only">
                    Interactive 3D globe showing server locations and threat status. Click on regions to view details.
                </DialogDescription>
                <div className="flex-1 relative">
                    <GlobeVisualization
                        onRegionSelect={setSelectedRegion}
                        selectedRegion={selectedRegion}
                    />
                    {selectedRegion && (
                        <RegionDetailPanel
                            region={selectedRegion}
                            onClose={() => setSelectedRegion(null)}
                        />
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default GlobeModal;
