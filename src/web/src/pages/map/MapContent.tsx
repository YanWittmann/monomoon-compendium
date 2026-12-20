import { useMapContext } from "./MapContext.tsx";
import { determineActiveLayers, determineMapMode, MAP_LAYERS } from "./MapLogic.ts";
import { useMemo } from "react";

export default function MapContent() {
    const mapContext = useMapContext();

    const { activeLayers, mapMode } = useMemo(() => {
        return {
            activeLayers: determineActiveLayers(mapContext.toggles),
            mapMode: determineMapMode(mapContext.toggles)
        }
    }, [mapContext.toggles]);

    return <div>
        {activeLayers.map(layer => MAP_LAYERS[layer].name).join(", ")}<br/>
        {mapMode}
    </div>;
}
