import { useMapContext } from "./useMapContext.ts";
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
        // new CoordinateGridLayer({ ...generalLayerOptions, pane: "debugOverlay" }).addTo(map);

        {
            const { tileWidth, tileHeight, maxNativeZoom, bounds } = mapManifest;
            const toLatLng = (px: number, py: number) => map.unproject([px, py], maxNativeZoom);

            const top = bounds.minY * tileHeight;
            const bottom = (bounds.maxY + 1) * tileHeight;
            const left = bounds.minX * tileWidth;
            const right = (bounds.maxX + 1) * tileWidth;

            const gridLines: L.LatLng[][] = [];
            for (let x = bounds.minX; x <= bounds.maxX + 1; x++) {
                gridLines.push([toLatLng(x * tileWidth, top), toLatLng(x * tileWidth, bottom)]);
            }
            for (let y = bounds.minY; y <= bounds.maxY + 1; y++) {
                gridLines.push([toLatLng(left, y * tileHeight), toLatLng(right, y * tileHeight)]);
            }

            L.polyline(gridLines, {
                color: 'white',
                opacity: 0.5,
                weight: 1,
                interactive: false,
                pane: 'overlay',
                className: 'room-grid',
            }).addTo(map);

            const roomLabels = L.layerGroup();
            for (let x = bounds.minX; x <= bounds.maxX; x++) {
                for (let y = bounds.minY; y <= bounds.maxY; y++) {
                    const pad = (n: number) => (n < 0 ? "-" : "") + String(Math.abs(n)).padStart(2, "0");
                    const label = `${pad(x)} ${pad(-y)}`;
                    L.marker(toLatLng(x * tileWidth, y * tileHeight), {
                        icon: L.divIcon({ className: 'room-label', html: label, iconSize: [0, 0] }),
                        interactive: false,
                        pane: 'overlay',
                    }).addTo(roomLabels);
                }
            }

            const updateLabels = () => {
                if (map.getZoom() >= 3) roomLabels.addTo(map);
                else roomLabels.remove();
            };
            map.on('zoomend', updateLabels);
            updateLabels();
        }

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
        const container = mapRef.current?.getContainer();
        if (!mapManifest || !container) return;
        container.classList.toggle('show-grid', mapContext.toggles.includes('GRID'));
        container.classList.toggle('game-numbers', mapContext.toggles.includes('GAME_FONT'));
    }, [mapManifest, mapContext.toggles]);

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

// oxlint-disable-next-line no-unused-vars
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
