import { useMapContext } from "./MapContext.tsx";
import { determineActiveLayers, determineMapMode } from "./MapLogic.ts";
import { useEffect, useMemo, useRef, useState } from "react";
import L, { type DoneCallback, type GridLayerOptions, Point } from "leaflet";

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

        const generalLayerOptions: GridLayerOptions = {
            tileSize: new Point(mapManifest.tileWidth, mapManifest.tileHeight),
            maxNativeZoom: mapManifest.maxNativeZoom,
        };

        new EmptyLayer(generalLayerOptions, mapManifest).addTo(map);
        new CoordinateGridLayer(generalLayerOptions).addTo(map);

        const scale = 2 ** mapManifest.maxNativeZoom;
        const { minX, maxX, minY, maxY } = mapManifest.bounds;
        const bounds: L.LatLngBoundsExpression = [
            [(-(maxY + 1) * mapManifest.tileHeight) / scale, (minX * mapManifest.tileWidth) / scale],
            [(-minY * mapManifest.tileHeight) / scale, ((maxX + 1) * mapManifest.tileWidth) / scale],
        ];
        map.fitBounds(bounds);

        return () => {
            map.remove();
            containerRef.current = null;
        };
    }, [mapManifest]);

    /*return <div>
        {activeLayers.map(layer => MAP_LAYERS[layer].name).join(", ")}<br/>
        {mapMode}
    </div>;*/

    return <div ref={containerRef} className="h-full w-full pixelated"/>
}

// https://leafletjs.com/reference.html#gridlayer
class EmptyLayer extends L.GridLayer {
    mapManifest: MapManifest;

    constructor(options: L.GridLayerOptions, mapManifest: MapManifest) {
        super(options);
        this.mapManifest = mapManifest;
    }

    createTile(coords: L.Coords, done: DoneCallback) {
        // create a <canvas> element for drawing
        const tile = L.DomUtil.create('canvas', 'leaflet-tile');

        // setup tile width and height according to the options
        const size = this.getTileSize();
        tile.width = size.x;
        tile.height = size.y;

        // get a canvas context and draw something on it using coords.x, coords.y and coords.z
        const ctx = tile.getContext('2d');
        if (ctx) {
            const bgUrl = `${import.meta.env.BASE_URL}maps-v1/bg.webp`;
            const img = new Image();
            img.onload = () => {
                const repeat = Math.pow(2, this.mapManifest.maxNativeZoom - coords.z);
                const subTileW = size.x / repeat;
                const subTileH = size.y / repeat;

                for (let x = 0; x < repeat; x++) {
                    for (let y = 0; y < repeat; y++) {
                        ctx.drawImage(img, x * subTileW, y * subTileH, subTileW, subTileH);
                    }
                }

                done(undefined, tile);
            };
            img.onerror = () => done(new Error(`Failed to load ${bgUrl}`));
            img.src = bgUrl;
        }

        // return the tile so it can be rendered on screen
        return tile;
    }
}

class CoordinateGridLayer extends L.GridLayer {
    createTile(coords: L.Coords) {
        const tile = L.DomUtil.create('canvas', 'leaflet-tile');

        const size = this.getTileSize();
        tile.width = size.x;
        tile.height = size.y;

        const ctx = tile.getContext('2d');
        if (ctx) {
            ctx.strokeStyle = 'red';
            ctx.strokeRect(0, 0, size.x, size.y);
            ctx.fillStyle = 'white';
            ctx.font = '16px sans-serif';
            ctx.fillText(`${coords.x}, ${coords.y}, ${coords.z}`, 8, 20);
        }

        return tile;
    }
}
