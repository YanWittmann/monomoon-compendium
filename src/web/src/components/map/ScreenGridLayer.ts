import L from 'leaflet';

export interface MapManifest {
    tileWidth: number;
    tileHeight: number;
    maxNativeZoom: number;
    bounds: { minX: number; maxX: number; minY: number; maxY: number };
    layers: string[];
    hasFallback: boolean;
    variants: Record<string, Record<string, Record<string, string[]>>>;
}

interface ScreenGridOptions extends L.GridLayerOptions {
    baseUrl: string;
    tileKeysByZoom: Record<string, Set<string>>;
    fallbackDir?: string; // Only passed for the 'base' layer
}

export class ScreenGridLayer extends L.GridLayer {
    private opts: ScreenGridOptions;

    constructor(options: ScreenGridOptions) {
        super(options);
        this.opts = options;
    }

    createTile(coords: L.Coords, done: L.DoneCallback): HTMLElement {
        const key = `${coords.x},${coords.y}`;
        const exists = this.opts.tileKeysByZoom[String(coords.z)]?.has(key);

        let url: string | undefined;
        if (exists) {
            url = `${this.opts.baseUrl}/${coords.z}/${coords.x}_${coords.y}.webp`;
        } else if (this.opts.fallbackDir) {
            url = `${this.opts.fallbackDir}/z${coords.z}.webp`;
        }

        // Missing overlay tile -> return empty div with 0 network requests
        if (!url) {
            const empty = document.createElement('div');
            queueMicrotask(() => done(undefined, empty));
            return empty;
        }

        const img = document.createElement('img');
        img.alt = '';
        img.onload = () => done(undefined, img);
        img.onerror = () => done(new Error(`Failed to load ${url}`), img);
        img.src = url;
        return img;
    }
}