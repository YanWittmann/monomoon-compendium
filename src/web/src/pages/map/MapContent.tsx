import { useMapContext } from "./MapContext.tsx";
import { determineActiveLayers, MAP_LAYERS } from "./MapLogic.ts";

export default function MapContent() {
    const mapContext = useMapContext();
    const activeLayers = determineActiveLayers(mapContext.toggles);

    return <div>
        {activeLayers.map(layer => MAP_LAYERS[layer].name).join(", ")}
    </div>;
}
