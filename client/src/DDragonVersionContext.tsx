import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { fetchDDragonVersion } from './api';

const DDragonVersionContext = createContext('15.1.1');

export function DDragonProvider({ children }: { children: ReactNode }) {
    const [version, setVersion] = useState('15.1.1');

    useEffect(() => {
        fetchDDragonVersion()
            .then(setVersion)
            .catch(() => { /* keep fallback */ });
    }, []);

    return (
        <DDragonVersionContext.Provider value={version}>
            {children}
        </DDragonVersionContext.Provider>
    );
}

export function useDDragonVersion(): string {
    return useContext(DDragonVersionContext);
}

/** Build a Data Dragon CDN URL for a champion square icon. */
export function championIconUrl(version: string, championName: string): string {
    return `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${championName}.png`;
}

/** Build a Data Dragon CDN URL for a profile icon. */
export function profileIconUrl(version: string, profileIconId: number): string {
    return `https://ddragon.leagueoflegends.com/cdn/${version}/img/profileicon/${profileIconId}.png`;
}
