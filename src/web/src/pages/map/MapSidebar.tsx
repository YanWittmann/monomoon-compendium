import { useMapContext } from "./MapContext.tsx";
import { MAP_TOGGLES, type MapLayerToggleKey } from "./MapLogic.ts";

export default function MapSidebar() {
    const mapContext = useMapContext();

    return <div className="flex flex-col">
        {(Object.keys(MAP_TOGGLES) as MapLayerToggleKey[]).map(toggle => {
            const def = MAP_TOGGLES[toggle];
            const active = mapContext.toggles.includes(toggle);
            return <button key={toggle}
                           onClick={_ => mapContext.toggleToggle(toggle)}>{def.name} {active ? "YA" : "NA"}</button>
        })}
    </div>
}
