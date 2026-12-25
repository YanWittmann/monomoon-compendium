import { type ReactNode, useState } from "react";
import { type MapLayerToggleKey } from "./MapLogic.ts";
import { MapContext, type MapContextType } from "./useMapContext.ts";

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
