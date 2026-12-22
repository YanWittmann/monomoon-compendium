import { useMapContext } from "./MapContext.tsx";
import {
    determineActiveLayers,
    determineMapMode,
    MAP_LAYERS,
    type MapLayer,
    type MapLayerKey,
    type MapMode
} from "./MapLogic.ts";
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

function constructDefaultGeneralLayerOptions(mapManifest: MapManifest) {
    const generalLayerOptions: GridLayerOptions = {
        tileSize: new Point(mapManifest.tileWidth, mapManifest.tileHeight),
        maxNativeZoom: mapManifest.maxNativeZoom,
        keepBuffer: 3,
    };
    return generalLayerOptions;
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
            minZoom: 1,
            maxZoom: mapManifest.maxNativeZoom + 2,
            fadeAnimation: false,
            zoomSnap: 0.5,
            zoomDelta: 0.5,
            wheelPxPerZoomLevel: 120
        });
        mapRef.current = map;

        map.createPane('emptyBackground');
        map.getPane('emptyBackground')!.style.zIndex = '150';

        map.createPane('grid');
        map.getPane('grid')!.style.zIndex = '200';

        map.createPane('overlay');
        map.getPane('overlay')!.style.zIndex = '630';

        map.createPane('debugOverlay');
        map.getPane('debugOverlay')!.style.zIndex = '640';
        map.getPane('debugOverlay')!.style.pointerEvents = 'none';

        const generalLayerOptions = constructDefaultGeneralLayerOptions(mapManifest);

        new EmptyLayer({ ...generalLayerOptions, pane: "emptyBackground" }, mapManifest).addTo(map);
        // new CoordinateGridLayer({ ...generalLayerOptions, pane: "debugOverlay" }).addTo(map);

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

    useEffect(() => {
        if (!mapManifest || !mapRef.current) return;
        const map = mapRef.current;

        const alreadyPresentLayers: MapLayerKey[] = [];

        map.eachLayer(layer => {
            if (layer instanceof ActualContentLayer) {
                if (layer.mapMode !== mapMode || !activeLayers.includes(layer.layerKey)) {
                    map.removeLayer(layer);
                } else {
                    alreadyPresentLayers.push(layer.layerKey);
                }
            }
        });

        const generalLayerOptions = constructDefaultGeneralLayerOptions(mapManifest);

        for (let layer of activeLayers) {
            if (alreadyPresentLayers.includes(layer)) continue;
            const index = Object.keys(MAP_LAYERS).indexOf(layer);
            new ActualContentLayer({
                ...generalLayerOptions,
                pane: "grid",
                zIndex: index
            }, mapManifest, mapMode, layer).addTo(map);
        }
    }, [mapRef, mapManifest, mapMode, activeLayers]);

    /*return <div>
        {activeLayers.map(layer => MAP_LAYERS[layer].name).join(", ")}<br/>
        {mapMode}
    </div>;*/

    return <div ref={containerRef} className="h-full w-full pixelated"/>
}

// https://leafletjs.com/reference.html#gridlayer
class ActualContentLayer extends L.GridLayer {
    mapManifest: MapManifest;
    mapMode: MapMode;
    layerKey: MapLayerKey;
    layerDef: MapLayer;

    constructor(options: L.GridLayerOptions, mapManifest: MapManifest, mapMode: MapMode, layer: MapLayerKey) {
        super(options);
        this.mapManifest = mapManifest;
        this.mapMode = mapMode;
        this.layerKey = layer;
        this.layerDef = MAP_LAYERS[layer];
    }

    _getTiledPixelBounds(center: L.LatLng): L.Bounds {
        const bounds = super._getTiledPixelBounds(center);
        const pad = this.getTileSize(); // one extra tile on each side
        return new L.Bounds(bounds.min!.subtract(pad), bounds.max!.add(pad));
    }

    createTile(coords: L.Coords, done: DoneCallback) {
        const tile = L.DomUtil.create('canvas', 'leaflet-tile');

        const size = this.getTileSize();
        tile.width = size.x;
        tile.height = size.y;

        if (this.mapManifest.variants[this.mapMode]?.[this.layerDef.id]?.[coords.z]?.includes(`${coords.x},${coords.y}`)) {
            const ctx = tile.getContext('2d');
            if (ctx) {
                const imgUrl = `${import.meta.env.BASE_URL}maps-v1/${this.mapMode}/${this.layerDef.id}/${coords.z}/${coords.x}_${coords.y}.webp`;
                const img = new Image();
                img.onload = () => {
                    ctx.drawImage(img, 0, 0, size.x, size.y);
                    done(undefined, tile);
                };
                img.onerror = () => done(new Error(`Failed to load ${imgUrl}`));
                img.src = imgUrl;
            }
        }

        return tile;
    }
}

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
                ctx.fillStyle = "black";
                ctx.fillRect(0, 0, size.x, size.y);

                if (coords.z > 0) {
                    const repeat = Math.pow(2, this.mapManifest.maxNativeZoom - coords.z);
                    const subTileW = size.x / repeat;
                    const subTileH = size.y / repeat;

                    if (coords.z <= 3) {
                        ctx.globalAlpha = 0.5;
                    }

                    for (let x = 0; x < repeat; x++) {
                        for (let y = 0; y < repeat; y++) {
                            ctx.drawImage(img, x * subTileW, y * subTileH, subTileW, subTileH);
                        }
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
