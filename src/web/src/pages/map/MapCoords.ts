import L from "leaflet";
import type { MapManifest } from "./MapContent.tsx";

// the map works in tile coordinates: one tile per room at max zoom, with y pointing down like Leaflet.
// game coordinates (y pointing up) only appear in room labels, and the build converts room names to tile coordinates.

export interface TileCoords {
    x: number;
    y: number;
}

export function tileKey(x: number, y: number): string {
    return `${x},${y}`;
}

export function tileToLatLng(map: L.Map, manifest: MapManifest, x: number, y: number): L.LatLng {
    return map.unproject([x * manifest.tileWidth, y * manifest.tileHeight], manifest.maxNativeZoom);
}

export function latLngToTile(map: L.Map, manifest: MapManifest, latLng: L.LatLng): TileCoords {
    const point = map.project(latLng, manifest.maxNativeZoom);
    return { x: Math.floor(point.x / manifest.tileWidth), y: Math.floor(point.y / manifest.tileHeight) };
}

export function isRoomOnMap(manifest: MapManifest, room: TileCoords): boolean {
    const { minX, maxX, minY, maxY } = manifest.bounds;
    return room.x >= minX && room.x <= maxX && room.y >= minY && room.y <= maxY;
}

// "21 20", "21_20", "21,20", "-1 6"
export function parseRoomLabel(text: string): TileCoords | null {
    const match = /^\s*(-?\d+)[\s_,]+(-?\d+)\s*$/.exec(text);
    if (!match) return null;
    return { x: Number(match[1]), y: -Number(match[2]) };
}

export function formatRoomLabel(x: number, y: number): string {
    const pad = (n: number) => (n < 0 ? "-" : "") + String(Math.abs(n)).padStart(2, "0");
    return `${pad(x)} ${pad(-y)}`;
}
