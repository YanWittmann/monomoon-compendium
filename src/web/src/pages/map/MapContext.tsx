import { type ReactNode, useState } from "react";
import { type MapLayerToggleKey } from "./MapLogic.ts";
import { type TileCoords } from "./MapCoords.ts";
import { MapContext, type MapContextType } from "./useMapContext.ts";

export function MapContextProvider({ children }: { children: ReactNode }) {
    const [toggles, setToggles] = useState<MapLayerToggleKey[]>(["BLOCKS", "CREATURES", "DARKNESS", "STONES"]);
    const [currentRoom, setCurrentRoom] = useState<TileCoords | null>(null);
    const [targetRoom, setTargetRoom] = useState<TileCoords | null>(null);

    const value: MapContextType = {
        toggles,
        toggleToggle: toggle => {
            setToggles(toggles => toggles.includes(toggle) ? toggles.filter(l => l !== toggle) : [...toggles, toggle]);
        },
        currentRoom,
        setCurrentRoom: room => {
            setCurrentRoom(previous => previous?.x === room.x && previous?.y === room.y ? previous : room);
        },
        targetRoom,
        goToRoom: room => setTargetRoom({ ...room }),
    };

    return <MapContext.Provider value={value}>{children}</MapContext.Provider>;
}
