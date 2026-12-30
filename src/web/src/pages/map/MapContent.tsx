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
import { formatRoomLabel, isRoomOnMap, latLngToTile, tileKey, tileToLatLng } from "./MapCoords.ts";

export interface MapManifest {
    tileWidth: number;
    tileHeight: number;
    maxNativeZoom: number;
    bounds: { minX: number; maxX: number; minY: number; maxY: number };
    variants: Record<string, Record<string, Record<string, string[]>>>;
    alternates: Record<string, MapAlternate[]>;
}

export interface MapAlternate {
    label: string;
    image: string;
}

interface ShownAlternate {
    x: number;
    y: number;
    index: number;
}

// zoom level from which single rooms are large enough to read labels and click
const ROOM_DETAIL_ZOOM = 3;

const alternateUrl = (alternate: MapAlternate) => `${import.meta.env.BASE_URL}maps/layers/alternates/${alternate.image}`;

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
    const [shownAlternates, setShownAlternates] = useState<Record<string, ShownAlternate>>({});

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
            doubleClickZoom: false,
        });
        mapRef.current = map;

        map.createPane('emptyBackground');
        map.getPane('emptyBackground')!.style.zIndex = '150';

        map.createPane('grid');
        map.getPane('grid')!.style.zIndex = '200';

        map.createPane('alternates');
        map.getPane('alternates')!.style.zIndex = '300';

        map.createPane('overlay');
        map.getPane('overlay')!.style.zIndex = '630';

        map.createPane('debugOverlay');
        map.getPane('debugOverlay')!.style.zIndex = '640';
        map.getPane('debugOverlay')!.style.pointerEvents = 'none';

        const generalLayerOptions = constructDefaultGeneralLayerOptions(mapManifest);

        new EmptyLayer({ ...generalLayerOptions, pane: "emptyBackground" }, mapManifest).addTo(map);
        // new CoordinateGridLayer({ ...generalLayerOptions, pane: "debugOverlay" }).addTo(map);

        const { minX, maxX, minY, maxY } = mapManifest.bounds;
        const toLatLng = (x: number, y: number) => tileToLatLng(map, mapManifest, x, y);

        {
            const gridLines: L.LatLng[][] = [];
            for (let x = minX; x <= maxX + 1; x++) {
                gridLines.push([toLatLng(x, minY), toLatLng(x, maxY + 1)]);
            }
            for (let y = minY; y <= maxY + 1; y++) {
                gridLines.push([toLatLng(minX, y), toLatLng(maxX + 1, y)]);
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
            const alternateOutlines: L.LatLng[][] = [];
            for (let x = minX; x <= maxX; x++) {
                for (let y = minY; y <= maxY; y++) {
                    L.marker(toLatLng(x, y), {
                        icon: L.divIcon({ className: 'room-label', html: formatRoomLabel(x, y), iconSize: [0, 0] }),
                        interactive: false,
                        pane: 'overlay',
                    }).addTo(roomLabels);

                    if (mapManifest.alternates[tileKey(x, y)]) {
                        alternateOutlines.push([toLatLng(x, y), toLatLng(x + 1, y), toLatLng(x + 1, y + 1), toLatLng(x, y + 1), toLatLng(x, y)]);
                    }
                }
            }

            L.polyline(alternateOutlines, {
                color: '#ffd54a',
                weight: 2,
                dashArray: '6 4',
                interactive: false,
                pane: 'overlay',
                className: 'room-alternates',
            }).addTo(map);

            const updateLabels = () => {
                if (map.getZoom() >= ROOM_DETAIL_ZOOM) roomLabels.addTo(map);
                else roomLabels.remove();
            };
            map.on('zoomend', updateLabels);
            updateLabels();
        }

        map.fitBounds(L.latLngBounds(toLatLng(minX, minY), toLatLng(maxX + 1, maxY + 1)));

        const PIXELATED_FROM_ZOOM = mapManifest.maxNativeZoom;
        const updatePixelated = () => {
            map.getContainer().classList.toggle('pixelated', map.getZoom() >= PIXELATED_FROM_ZOOM);
        };
        map.on('zoomend', updatePixelated);
        updatePixelated();

        // click through alternates
        map.on('click', e => {
            if (map.getZoom() < ROOM_DETAIL_ZOOM) return;

            const { x, y } = latLngToTile(map, mapManifest, e.latlng);
            const key = tileKey(x, y);
            const alternateCount = mapManifest.alternates[key]?.length ?? 0;
            if (alternateCount === 0) return;

            setShownAlternates(shown => {
                const next = { ...shown };
                const index = (shown[key]?.index ?? -1) + 1;
                if (index < alternateCount) next[key] = { x, y, index };
                else delete next[key];
                return next;
            });
        });

        map.on('mousemove', e => {
            const room = latLngToTile(map, mapManifest, e.latlng);
            if (isRoomOnMap(mapManifest, room)) mapContext.setCurrentRoom(room);
        });

        return () => {
            map.remove();
            containerRef.current = null;
        };
    }, [mapManifest]);

    useEffect(() => {
        const container = mapRef.current?.getContainer();
        if (!mapManifest || !container) return;
        container.classList.toggle('show-grid', mapContext.toggles.includes('GRID'));
        container.classList.toggle('show-alternates', mapContext.toggles.includes('ALTERNATES'));
        container.classList.toggle('game-numbers', mapContext.toggles.includes('GAME_FONT'));
    }, [mapManifest, mapContext.toggles]);

    useEffect(() => {
        const map = mapRef.current;
        const room = mapContext.targetRoom;
        if (!mapManifest || !map || !room || !isRoomOnMap(mapManifest, room)) return;

        const { x, y } = room;
        map.flyTo(tileToLatLng(map, mapManifest, x + 0.5, y + 0.5), Math.max(map.getZoom(), ROOM_DETAIL_ZOOM + 1));
        mapContext.setCurrentRoom(room);
    }, [mapManifest, mapContext.targetRoom]);

    useEffect(() => {
        const map = mapRef.current;
        if (!mapManifest || !map) return;

        const shownLayers = Object.values(shownAlternates).map(({ x, y, index }) => {
            const alternate = mapManifest.alternates[tileKey(x, y)][index];
            const bounds = L.latLngBounds(tileToLatLng(map, mapManifest, x, y), tileToLatLng(map, mapManifest, x + 1, y + 1));

            return L.imageOverlay(alternateUrl(alternate), bounds, {
                pane: 'alternates',
                className: 'room-alternate',
                interactive: true
            })
                .bindTooltip(alternate.label, { direction: 'top', className: 'alternate-label' })
                .on('tooltipopen', e => e.tooltip.setLatLng(tileToLatLng(map, mapManifest, x + 0.5, y)))
                .addTo(map);
        });

        return () => shownLayers.forEach(layer => layer.remove());
    }, [mapManifest, shownAlternates]);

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

        if (this.mapManifest.variants[this.mapMode]?.[this.layerDef.id]?.[coords.z]?.includes(tileKey(coords.x, coords.y))) {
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
