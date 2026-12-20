import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ScreenGridLayer } from "../../components/map/ScreenGridLayer.ts";
import type { MapManifest } from "../../components/map/ScreenGridLayer.ts";
import { BackgroundGridLayer } from "../../components/map/BackgroundGridLayer.ts";

const LAYER_ORDER = [
    'base',
    'blocks_off',
    'stones_on',
    'blue',
    'crimson',
    'creatures',
    'creatures_blue',
    'creatures_crimson',
    'darkness_off',
];

type ToggleId = 'blocks' | 'stones' | 'blue' | 'crimson' | 'creatures' | 'darkness_off';

const UI_TOGGLES: { id: ToggleId; label: string; defaultOn: boolean }[] = [
    { id: 'blocks',       label: 'Blocks',       defaultOn: true },
    { id: 'stones',       label: 'Stones',       defaultOn: true },
    { id: 'blue',         label: 'Blue',         defaultOn: true },
    { id: 'crimson',      label: 'Crimson',      defaultOn: true },
    { id: 'creatures',    label: 'Creatures',    defaultOn: true },
    { id: 'darkness_off', label: 'No Darkness',  defaultOn: true },
];

function resolveActiveLayers(toggles: Set<ToggleId>): Set<string> {
    const layers = new Set<string>(['base']);

    if (!toggles.has('blocks'))      layers.add('blocks_off'); // inverted!
    if (toggles.has('stones'))       layers.add('stones_on');
    if (toggles.has('blue'))         layers.add('blue');
    if (toggles.has('crimson'))      layers.add('crimson');
    if (toggles.has('darkness_off')) layers.add('darkness_off');

    if (toggles.has('creatures')) {
        if (toggles.has('crimson'))    layers.add('creatures_crimson');
        if (toggles.has('blue'))  layers.add('creatures_blue');
        layers.add('creatures');
    }

    return layers;
}

export default function MapV1Page() {
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<L.Map | null>(null);
    const activeGridLayersRef = useRef<Map<string, ScreenGridLayer>>(new Map());

    const [manifest, setManifest] = useState<MapManifest | null>(null);
    const [variant, setVariant] = useState<'fresh' | 'completed'>('fresh');
    const [enabledToggles, setEnabledToggles] = useState<Set<ToggleId>>(
        () => new Set(UI_TOGGLES.filter((t) => t.defaultOn).map((t) => t.id))
    );

    // 1. Fetch manifest.json once on mount
    useEffect(() => {
        let ignore = false;
        fetch(`${import.meta.env.BASE_URL}maps/manifest.json`)
            .then((res) => res.json())
            .then((data: MapManifest) => {
                if (!ignore) setManifest(data);
            });
        return () => { ignore = true; };
    }, []);

    // 2. Initialize Leaflet map once manifest is ready
    useEffect(() => {
        if (!manifest || !containerRef.current) return;

        const map = L.map(containerRef.current, {
            crs: L.CRS.Simple,
            minZoom: 0,
            maxZoom: manifest.maxNativeZoom + 2,
            fadeAnimation: false,
            zoomSnap: 1,
        });
        mapRef.current = map;

        new BackgroundGridLayer({
            imageUrl: `${import.meta.env.BASE_URL}maps/bg.webp`,
            tileWidth: manifest.tileWidth,
            tileHeight: manifest.tileHeight,
            tileSize: L.point(manifest.tileWidth, manifest.tileHeight),
            minNativeZoom: 0,
            maxNativeZoom: manifest.maxNativeZoom,
            minZoom: 0,
            maxZoom: manifest.maxNativeZoom + 2,
            zIndex: 0, // sits behind `base` (zIndex: 1)
        }).addTo(map);

        // Fit camera to the exact world bounds from manifest.json
        const scale = 2 ** manifest.maxNativeZoom;
        const { minX, maxX, minY, maxY } = manifest.bounds;
        const bounds: L.LatLngBoundsExpression = [
            [(-(maxY + 1) * manifest.tileHeight) / scale, (minX * manifest.tileWidth) / scale],
            [(-minY * manifest.tileHeight) / scale, ((maxX + 1) * manifest.tileWidth) / scale],
        ];
        map.fitBounds(bounds);

        const PIXELATED_FROM_ZOOM = manifest.maxNativeZoom;
        const updatePixelated = () => {
            map.getContainer().classList.toggle('pixelated', map.getZoom() >= PIXELATED_FROM_ZOOM);
        };
        map.on('zoomend', updatePixelated);
        updatePixelated();

        return () => {
            map.remove();
            mapRef.current = null;
            activeGridLayersRef.current.clear();
        };
    }, [manifest]);

    // 3. Rebuild visible Leaflet layers whenever variant or checkboxes change
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !manifest) return;

        const variantData = manifest.variants[variant];
        if (!variantData) return;

        const active = activeGridLayersRef.current;

        // 1. Decide which layers SHOULD be on the map right now
        const resolvedLayers = resolveActiveLayers(enabledToggles);
        const desiredLayers = LAYER_ORDER.filter(
            (name) => resolvedLayers.has(name) && variantData[name]
        );
        const desiredKeys = new Set(desiredLayers.map((name) => `${variant}:${name}`));

        // 2. Remove ONLY layers that are no longer wanted
        for (const [key, layer] of active.entries()) {
            if (!desiredKeys.has(key)) {
                map.removeLayer(layer);
                active.delete(key);
            }
        }

        // 3. Add ONLY layers that aren't already mounted
        desiredLayers.forEach((layerName) => {
            const key = `${variant}:${layerName}`;
            if (active.has(key)) return; // Already on the map! Don't touch it.

            const tileKeysByZoom: Record<string, Set<string>> = {};
            for (const [z, keys] of Object.entries(variantData[layerName])) {
                tileKeysByZoom[z] = new Set(keys);
            }

            const gridLayer = new ScreenGridLayer({
                tileSize: L.point(manifest.tileWidth, manifest.tileHeight),
                minNativeZoom: 0,
                maxNativeZoom: manifest.maxNativeZoom,
                minZoom: 0,
                maxZoom: manifest.maxNativeZoom + 2,
                zIndex: LAYER_ORDER.indexOf(layerName) + 1,
                baseUrl: `${import.meta.env.BASE_URL}maps/${variant}/${layerName}`,
                tileKeysByZoom,
                fallbackDir:
                    layerName === 'base' && manifest.hasFallback
                        ? `${import.meta.env.BASE_URL}maps/fallback`
                        : undefined,
            }).addTo(map);

            active.set(key, gridLayer);
        });
    }, [manifest, variant, enabledToggles]);

    function toggleLayer(id: ToggleId) {
        setEnabledToggles((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }

    return (
        <div className="flex flex-col gap-3">
            {/* Simple control bar — style and expand this however you like */}
            <div className="flex flex-wrap items-center gap-4">
                <div className="flex gap-1">
                    {(['fresh', 'completed'] as const).map((v) => (
                        <button
                            key={v}
                            onClick={() => setVariant(v)}
                            className={`rounded px-3 py-1 text-sm font-medium ${
                                variant === v ? 'bg-blue-600 text-white' : 'bg-neutral-200 text-neutral-800'
                            }`}
                        >
                            {v}
                        </button>
                    ))}
                </div>

                <div className="flex flex-wrap gap-3 text-sm">
                    {UI_TOGGLES.map(({ id, label }) => (
                        <label key={id} className="flex items-center gap-1 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={enabledToggles.has(id)}
                                onChange={() => toggleLayer(id)}
                            />
                            {label}
                        </label>
                    ))}
                </div>
            </div>

            {/* Leaflet canvas */}
            <div ref={containerRef} className="h-[75vh] w-full rounded border bg-neutral-900" />
        </div>
    );
}