import { createContext, type ReactNode, useContext, useState } from "react";
import { type MapLayerToggleKey } from "./MapLogic.ts";

export interface MapContextType {
    toggles: MapLayerToggleKey[];
    toggleToggle: (layer: MapLayerToggleKey) => void;
}

const MapContext = createContext<MapContextType | null>(null);

export const useMapContext = () => {
    const context = useContext(MapContext);
    if (!context) {
        throw new Error("useMapContext must be used within a MapContextProvider");
    }
    return context;
};

export function MapContextProvider({ children }: { children: ReactNode }) {
    const [toggles, setToggles] = useState<MapLayerToggleKey[]>(["BLOCKS", "CREATURES", "DARKNESS", "STONES"]);

    const value: MapContextType = {
        toggles,
        toggleToggle: toggle => {
            setToggles(toggles => toggles.includes(toggle) ? toggles.filter(l => l !== toggle) : [...toggles, toggle]);
        }
    };

    return <MapContext.Provider value={value}>{children}</MapContext.Provider>;
}
