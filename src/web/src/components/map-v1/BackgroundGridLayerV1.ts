import L from 'leaflet';

interface BackgroundGridOptionsV1 extends L.GridLayerOptions {
    imageUrl: string;
    tileWidth: number;
    tileHeight: number;
    maxNativeZoom: number;
}

export class BackgroundGridLayerV1 extends L.GridLayer {
    private opts: BackgroundGridOptionsV1;
    private imagePromise: Promise<HTMLImageElement>;

    constructor(options: BackgroundGridOptionsV1) {
        super(options);
        this.opts = options;

        // Load the single background image once and share it across all tiles
        this.imagePromise = new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error(`Failed to load ${options.imageUrl}`));
            img.src = options.imageUrl;
        });
    }

    createTile(coords: L.Coords, done: L.DoneCallback): HTMLElement {
        const { tileWidth, tileHeight, maxNativeZoom } = this.opts;
        const canvas = document.createElement('canvas');
        canvas.width = tileWidth;
        canvas.height = tileHeight;

        this.imagePromise
            .then((img) => {
                const ctx = canvas.getContext('2d');
                if (!ctx) return;

                const scale = 2 ** (coords.z - maxNativeZoom);
                ctx.imageSmoothingEnabled = coords.z < maxNativeZoom;
                ctx.imageSmoothingQuality = 'high';

                const pattern = ctx.createPattern(img, 'repeat');
                if (pattern) {
                    // Align pattern seamlessly across every tile edge (even for negative coords)
                    pattern.setTransform(
                        new DOMMatrix()
                            .translate(-coords.x * tileWidth, -coords.y * tileHeight)
                            .scale(scale)
                    );
                    ctx.fillStyle = pattern;
                    ctx.fillRect(0, 0, tileWidth, tileHeight);
                }
                done(undefined, canvas);
            })
            .catch((err) => done(err, canvas));

        return canvas;
    }
}
