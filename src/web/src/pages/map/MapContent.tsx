import { useMapContext } from "./MapContext.tsx";
import { determineActiveLayers, determineMapMode } from "./MapLogic.ts";
import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { BackgroundGridLayerV1 } from "../../components/map-v1/BackgroundGridLayerV1.ts";

export interface MapManifest {
    tileWidth: number;
    tileHeight: number;
    maxNativeZoom: number;
    bounds: { minX: number; maxX: number; minY: number; maxY: number };
    layers: string[];
    hasFallback: boolean;
    variants: Record<string, Record<string, Record<string, string[]>>>;
}

export default function MapContent() {
    const mapContext = useMapContext();
    const [mapManifest, setMapManifest] = useState<MapManifest | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<L.Map | null>(null);

    const { activeLayers, mapMode } = useMemo(() => {
        return {
            activeLayers: determineActiveLayers(mapContext.toggles),
            mapMode: determineMapMode(mapContext.toggles)
        }
    }, [mapContext.toggles]);
    console.log(activeLayers, mapMode);

    useEffect(() => {
        let ignore = false;
        fetch(`${import.meta.env.BASE_URL}maps-v1/manifest.json`)
            .then((res) => res.json())
            .then((data: MapManifest) => {
                if (!ignore) setMapManifest(data);
                console.log(data);
            });
        return () => {
            ignore = true;
        };
    }, []);

    useEffect(() => {
        if (!mapManifest || !containerRef.current) return;

        const map = L.map(containerRef.current, {
            crs: L.CRS.Simple,
            minZoom: 0,
            maxZoom: mapManifest.maxNativeZoom + 2,
            fadeAnimation: false,
            zoomSnap: 1,
        });
        mapRef.current = map;

        return () => {
            map.remove();
            containerRef.current = null;
        };
    }, [mapManifest]);

    /*return <div>
        {activeLayers.map(layer => MAP_LAYERS[layer].name).join(", ")}<br/>
        {mapMode}
    </div>;*/

    return <div ref={containerRef} className="h-full w-full"/>
}
