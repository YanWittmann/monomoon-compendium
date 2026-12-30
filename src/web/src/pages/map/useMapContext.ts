import { createContext, useContext } from "react";
import { type MapLayerToggleKey } from "./MapLogic.ts";
import { type TileCoords } from "./MapCoords.ts";

// kept apart from the provider component, fast refresh needs component files to export only components
export interface MapContextType {
    toggles: MapLayerToggleKey[];
    toggleToggle: (layer: MapLayerToggleKey) => void;
    hoveredRoom: TileCoords | null;
    setHoveredRoom: (room: TileCoords | null) => void;
}

export const MapContext = createContext<MapContextType | null>(null);

export const useMapContext = () => {
    const context = useContext(MapContext);
    if (!context) {
        throw new Error("useMapContext must be used within a MapContextProvider");
    }
    return context;
};
