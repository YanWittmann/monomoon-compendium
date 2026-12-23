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
        fetch(`${import.meta.env.BASE_URL}maps/layers/manifest.json`)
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
            wheelPxPerZoomLevel: 120,
            zoomControl: false,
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
        new ScreenGrid({
            ...generalLayerOptions,
            maxNativeZoom: undefined,
            pane: "overlay",
        }, mapManifest).addTo(map);
        new CoordinateGridLayer({ ...generalLayerOptions, pane: "debugOverlay" }).addTo(map);

        const scale = 2 ** mapManifest.maxNativeZoom;
        const { minX, maxX, minY, maxY } = mapManifest.bounds;
        const bounds: L.LatLngBoundsExpression = [
            [(-(maxY + 1) * mapManifest.tileHeight) / scale, (minX * mapManifest.tileWidth) / scale],
            [(-minY * mapManifest.tileHeight) / scale, ((maxX + 1) * mapManifest.tileWidth) / scale],
        ];
        map.fitBounds(bounds);

        const PIXELATED_FROM_ZOOM = mapManifest.maxNativeZoom;
        const updatePixelated = () => {
            map.getContainer().classList.toggle('pixelated', map.getZoom() >= PIXELATED_FROM_ZOOM);
        };
        map.on('zoomend', updatePixelated);
        updatePixelated();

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

    return <div ref={containerRef} className="h-full w-full"/>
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
                const imgUrl = `${import.meta.env.BASE_URL}maps/layers/${this.mapMode}/${this.layerDef.id}/${coords.z}/${coords.x}_${coords.y}.webp`;
                const img = new Image();
                img.onload = () => {
                    ctx.drawImage(img, 0, 0, size.x, size.y);
                    done(undefined, tile);
                };
                img.onerror = () => done(new Error(`Failed to load ${imgUrl}`), tile);
                img.src = imgUrl;

                return tile;
            }
        }

        queueMicrotask(() => done(undefined, tile));
        return tile;
    }
}

class EmptyLayer extends L.GridLayer {
    mapManifest: MapManifest;
    bgImage: Promise<HTMLImageElement>;

    constructor(options: L.GridLayerOptions, mapManifest: MapManifest) {
        super(options);
        this.mapManifest = mapManifest;

        const bgUrl = `${import.meta.env.BASE_URL}maps/layers/bg.webp`;
        this.bgImage = new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error(`Failed to load ${bgUrl}`));
            img.src = bgUrl;
        });
    }

    createTile(coords: L.Coords, done: DoneCallback) {
        const tile = L.DomUtil.create('canvas', 'leaflet-tile');

        const size = this.getTileSize();
        tile.width = size.x;
        tile.height = size.y;

        const ctx = tile.getContext('2d');
        if (!ctx) {
            queueMicrotask(() => done(undefined, tile));
            return tile;
        }

        this.bgImage
            .then(img => {
                ctx.fillStyle = "black";
                ctx.fillRect(0, 0, size.x, size.y);

                if (coords.z > 0) {
                    const pattern = ctx.createPattern(img, 'repeat');
                    if (pattern) {
                        // each tile holds a whole number of image copies, so the pattern lines up across tiles without an offset
                        const scale = Math.pow(2, coords.z - this.mapManifest.maxNativeZoom);
                        pattern.setTransform(new DOMMatrix().scale(scale));

                        if (coords.z <= 3) {
                            ctx.globalAlpha = 0.5;
                        }
                        ctx.fillStyle = pattern;
                        ctx.fillRect(0, 0, size.x, size.y);
                    }
                }

                done(undefined, tile);
            })
            .catch(error => done(error, tile));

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

class ScreenGrid extends L.GridLayer {
    mapManifest: MapManifest;

    constructor(options: L.GridLayerOptions, mapManifest: MapManifest) {
        super(options);
        this.mapManifest = mapManifest;
    }

    protected createTile(coords: L.Coords): HTMLElement {
        const tile = L.DomUtil.create('canvas', 'leaflet-tile');
        const { x: tw, y: th } = this.getTileSize();
        tile.width = tw;
        tile.height = th;
        const ctx = tile.getContext('2d');
        if (!ctx) return tile;

        const sw = this.mapManifest.tileWidth, sh = this.mapManifest.tileHeight; // game screen size in pixels at maxNativeZoom
        const scale = Math.pow(2, coords.z - this.mapManifest.maxNativeZoom);

        const minCol = Math.floor((coords.x * tw / scale - 80 / scale) / sw);
        const maxCol = Math.floor(((coords.x + 1) * tw / scale) / sw);
        const minRow = Math.floor((coords.y * th / scale - 20 / scale) / sh);
        const maxRow = Math.floor(((coords.y + 1) * th / scale) / sh);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 1;
        ctx.font = '12px monospace';
        ctx.fillStyle = '#fff';

        for (let c = minCol; c <= maxCol; c++) {
            const x = Math.round(c * sw * scale - coords.x * tw) + 0.5;
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, th); ctx.stroke();
        }
        for (let r = minRow; r <= maxRow; r++) {
            const y = Math.round(r * sh * scale - coords.y * th) + 0.5;
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(tw, y); ctx.stroke();
        }
        if (sw * scale >= 36) {
            for (let r = minRow; r <= maxRow; r++) {
                for (let c = minCol; c <= maxCol; c++) {
                    ctx.fillText(`${c},${r}`, c * sw * scale - coords.x * tw + 5, r * sh * scale - coords.y * th + 14);
                }
            }
        }
        return tile;
    }
}