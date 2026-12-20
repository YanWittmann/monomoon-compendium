import MapSidebar from "./MapSidebar.tsx";
import MapContent from "./MapContent.tsx";
import { MapContextProvider, useMapContext } from "./MapContext.tsx";

export default function MapPage() {
    return <MapContextProvider>
        <div className="flex flex-1">
            <div className="border border-red-500 w-80">
                <MapSidebar/>
            </div>
            <div className="border border-red-500 flex-1">
                <MapContent/>
            </div>
        </div>
    </MapContextProvider>;
}
