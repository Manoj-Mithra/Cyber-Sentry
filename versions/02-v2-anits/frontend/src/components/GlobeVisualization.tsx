
import React, { useEffect, useRef, useState, useMemo } from 'react';
import Globe, { GlobeMethods } from 'react-globe.gl';
import { useTheme } from 'next-themes';
import { globeData, CloudRegion } from '@/lib/globeData';

interface GlobeVisualizationProps {
    onRegionSelect: (region: CloudRegion | null) => void;
    selectedRegion: CloudRegion | null;
}

const GlobeVisualization: React.FC<GlobeVisualizationProps> = ({ onRegionSelect, selectedRegion }) => {
    const globeRef = useRef<GlobeMethods | undefined>(undefined);
    const { theme } = useTheme();
    const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
    const containerRef = useRef<HTMLDivElement>(null);
    const lastMarkerClick = useRef<number>(0);


    useEffect(() => {
        const handleResize = () => {
            if (containerRef.current) {
                setDimensions({
                    width: containerRef.current.clientWidth,
                    height: containerRef.current.clientHeight
                });
            }
        };

        window.addEventListener('resize', handleResize);
        handleResize();

        return () => window.removeEventListener('resize', handleResize);
    }, []);

    useEffect(() => {
        if (globeRef.current) {
            // Auto-rotate
            globeRef.current.controls().autoRotate = true;
            globeRef.current.controls().autoRotateSpeed = 0.5;
        }
    }, []);

    // Real-time data simulation
    const [currentGlobeData, setCurrentGlobeData] = useState(globeData);

    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentGlobeData(prevData => {
                // Randomly update a region's honeypot status
                const newData = [...prevData];
                const randomRegionIndex = Math.floor(Math.random() * newData.length);
                const region = { ...newData[randomRegionIndex] };

                if (region.honeypots.length > 0) {
                    const hpIndex = Math.floor(Math.random() * region.honeypots.length);
                    const hp = { ...region.honeypots[hpIndex] };

                    // Toggle status randomly
                    const statuses: ('safe' | 'compromised' | 'offline')[] = ['safe', 'compromised', 'safe', 'safe', 'compromised'];
                    hp.status = statuses[Math.floor(Math.random() * statuses.length)];
                    hp.attacks += Math.floor(Math.random() * 10);

                    const newHoneypots = [...region.honeypots];
                    newHoneypots[hpIndex] = hp;
                    region.honeypots = newHoneypots;
                    newData[randomRegionIndex] = region;
                }
                return newData;
            });
        }, 2000);

        return () => clearInterval(interval);
    }, []);

    // Point data mapping
    const gData = useMemo(() => currentGlobeData.map(region => ({
        lat: region.lat,
        lng: region.lng,
        size: 1.5 + (region.honeypots.length * 0.1), // Adjusted size
        color: region.honeypots.some(hp => hp.status === 'compromised') ? '#ef4444' : '#22c55e',
        region: region
    })), [currentGlobeData]);

    // Rings for compromised regions
    const ringsData = useMemo(() => currentGlobeData
        .filter(r => r.honeypots.some(hp => hp.status === 'compromised'))
        .map(r => ({
            lat: r.lat,
            lng: r.lng,
            color: '#ef4444'
        })), [currentGlobeData]);

    const globeMaterial = {
        shininess: 1,
        color: '#ffffff',
    };

    return (
        <div
            ref={containerRef}
            className="w-full h-full min-h-[500px] relative overflow-hidden bg-black/20 rounded-lg border border-white/10"
        >
            <Globe
                ref={globeRef}
                width={dimensions.width}
                height={dimensions.height}
                globeImageUrl="//unpkg.com/three-globe/example/img/earth-blue-marble.jpg"
                bumpImageUrl="//unpkg.com/three-globe/example/img/earth-topology.png"
                backgroundImageUrl="//unpkg.com/three-globe/example/img/night-sky.png"
                globeMaterial={globeMaterial}

                pointsData={gData}
                pointAltitude={0.1}
                pointColor="color"
                pointRadius="size"
                pointsMerge={false} // Ensure individual points are renderered
                onPointClick={(point: any, event: any) => {
                    // Backup click handler for WebGL mesh
                    onRegionSelect(point.region);
                    if (globeRef.current) {
                        globeRef.current.controls().autoRotate = false;
                        globeRef.current.pointOfView({ lat: point.lat, lng: point.lng, altitude: 0.6 }, 800);
                    }
                }}

                showAtmosphere={true}
                atmosphereColor="lightskyblue" // Realistic atmosphere
                atmosphereAltitude={0.15}
                htmlElementsData={gData}
                htmlElement={(d: any) => {
                    const el = document.createElement('div');
                    const size = 16 + (d.region.honeypots.length * 2);
                    el.style.width = `${size * 2}px`; // Larger hit area
                    el.style.height = `${size * 2}px`;
                    el.style.borderRadius = '50%';
                    el.style.backgroundColor = d.color; // Keep color for debugging if opacity > 0
                    el.style.opacity = '0'; // INVISIBLE CLICK TARGET
                    el.style.cursor = 'pointer';
                    el.style.pointerEvents = 'auto';
                    el.style.zIndex = '1000';
                    el.className = 'globe-click-target';

                    // Removing visual effects from the invisible marker
                    el.onmouseenter = () => {
                        // Optional: Hover effect on cylinder? Not easily possible from here.
                        // But we can show cursor.
                        document.body.style.cursor = 'pointer';
                    };
                    el.onmouseleave = () => {
                        document.body.style.cursor = 'default';
                    };

                    el.onclick = (e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        lastMarkerClick.current = Date.now(); // Record click time
                        onRegionSelect(d.region);
                        if (globeRef.current) {
                            globeRef.current.controls().autoRotate = false;
                            globeRef.current.pointOfView({ lat: d.lat, lng: d.lng, altitude: 0.6 }, 800);
                        }
                    };
                    return el;
                }}
                onGlobeClick={(event: any) => {
                    // Ignore background clicks if we just clicked a marker (within 500ms)
                    if (Date.now() - lastMarkerClick.current < 500) return;

                    if (globeRef.current) {
                        // Resume auto-rotation if clicking background
                        globeRef.current.controls().autoRotate = true;
                        onRegionSelect(null);
                    }
                }}

                ringsData={ringsData}
                ringColor="color"
                ringMaxRadius={5}
                ringPropagationSpeed={2}
                ringRepeatPeriod={1000}

            />

            <div className="absolute top-4 left-4 p-2 bg-black/50 backdrop-blur rounded text-white text-xs pointer-events-none">
                Drag to rotate • Scroll to zoom • Click regions
            </div>
        </div>
    );
};

export default GlobeVisualization;
