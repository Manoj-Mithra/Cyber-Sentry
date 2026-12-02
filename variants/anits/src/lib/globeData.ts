
export interface Honeypot {
    id: string;
    name: string;
    status: 'safe' | 'compromised' | 'offline';
    attacks: number;
}

export interface CloudRegion {
    id: string;
    name: string;
    provider: 'AWS' | 'GCP' | 'Azure';
    lat: number;
    lng: number;
    honeypots: Honeypot[];
}

export const globeData: CloudRegion[] = [
    {
        id: 'us-east-1',
        name: 'US East (N. Virginia)',
        provider: 'AWS',
        lat: 38.0339,
        lng: -78.5079,
        honeypots: [
            { id: 'hp-1', name: 'SSH-Auth-Node', status: 'compromised', attacks: 1240 },
            { id: 'hp-2', name: 'Database-Mirror', status: 'safe', attacks: 45 },
        ],
    },
    {
        id: 'eu-west-1',
        name: 'Europe (Ireland)',
        provider: 'AWS',
        lat: 53.3498,
        lng: -6.2603,
        honeypots: [
            { id: 'hp-3', name: 'Web-Gateway', status: 'safe', attacks: 12 },
        ],
    },
    {
        id: 'ap-southeast-1',
        name: 'Asia Pacific (Singapore)',
        provider: 'GCP',
        lat: 1.3521,
        lng: 103.8198,
        honeypots: [
            { id: 'hp-4', name: 'Financial-Transaction-Log', status: 'offline', attacks: 0 },
            { id: 'hp-5', name: 'Admin-Portal', status: 'compromised', attacks: 5600 },
        ],
    },
    {
        id: 'sa-east-1',
        name: 'South America (São Paulo)',
        provider: 'Azure',
        lat: -23.5505,
        lng: -46.6333,
        honeypots: [
            { id: 'hp-6', name: 'Legacy-API', status: 'safe', attacks: 88 },
        ],
    },
];
