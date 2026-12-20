import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export default function CustomMapV1() {
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<L.Map | null>(null);

    useEffect(() => {
        if (!containerRef.current) return;

        // 1. Initialize map with flat coordinates
        const map = L.map(containerRef.current, {
            crs: L.CRS.Simple,
            minZoom: -2,
            maxZoom: 2,
        });
        mapRef.current = map;

        // 2. Define shared coordinate space (y, x)
        const bounds: L.LatLngBoundsExpression = [[0, 0], [1000, 1000]];

        const tileOptions: L.TileLayerOptions = {
            tileSize: L.point(640, 352),
            minNativeZoom: 0,
            maxNativeZoom: 0,
            minZoom: -3, // 1/8th scale
            maxZoom: 3,  // 8x scale
        };

        // 3. Create your two textures (replace with your image/tile URLs)
        const textureA = L.imageOverlay('/textures/map-a.png', bounds);
        const textureB = L.imageOverlay('/textures/map-b.png', bounds);

        // Add default texture & fit view
        textureA.addTo(map);
        map.fitBounds(bounds);

        // 4. Shared overlay layer group (stays visible regardless of texture)
        const markersGroup = L.layerGroup().addTo(map);
        // Example: L.circleMarker([500, 500]).addTo(markersGroup);

        // 5. Built-in switcher (or replace this with your own React state buttons)
        L.control.layers(
            { 'Texture A': textureA, 'Texture B': textureB },
            { 'Points of Interest': markersGroup }
        ).addTo(map);

        map.on('click', (e) => {
            console.log(`[${Math.round(e.latlng.lat)}, ${Math.round(e.latlng.lng)}]`);
        });

        // Cleanup for React StrictMode
        return () => {
            map.remove();
            mapRef.current = null;
        };
    }, []);

    return <div ref={containerRef} className="h-[600px] w-full bg-neutral-900" />;
}