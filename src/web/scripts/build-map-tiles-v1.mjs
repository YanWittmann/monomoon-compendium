import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

// --- CONFIG ---
const INPUT_DIR = '../../data/map/layers';
const OUTPUT_DIR = 'public/maps-v1';
const BASE_LAYER = 'base';

const TILE_W = 640;
const TILE_H = 352;
const CONCURRENCY = 12;

// Helper: parse "01_06.png" or "-2_04.png"
function parseCoords(filename) {
    const match = filename.match(/^(-?\d+)_(-?\d+)\.png$/i);
    if (!match) return null;

    let x = Number(match[1]);
    let y = -Number(match[2]);

    return { x: x === 0 ? 0 : x, y: y === 0 ? 0 : y };
}

// Helper: run async tasks in batches to avoid opening too many files at once
async function runBatched(items, fn) {
    for (let i = 0; i < items.length; i += CONCURRENCY) {
        await Promise.all(items.slice(i, i + CONCURRENCY).map(fn));
    }
}

// Helper: composite up to 4 tiles onto 1280x704, then nearest-neighbor downscale to 640x352
// (Two-step via raw buffer because sharp executes resize() BEFORE composite() in a single pipeline)
async function mergeAndDownscale(composites, outPath, kernel) {
    const { data, info } = await sharp({
        create: {
            width: TILE_W * 2,
            height: TILE_H * 2,
            channels: 4,
            background: { r: 0, g: 0, b: 0, alpha: 0 },
        },
    })
        .composite(composites)
        .raw()
        .toBuffer({ resolveWithObject: true });

    await sharp(data, { raw: info })
        .resize(TILE_W, TILE_H, { kernel }) // kernel: sharp.kernel.nearest
        .webp({ lossless: true })
        .toFile(outPath);
}

async function main() {
    console.time('Built map tiles in');

    // 1. Scan raw-maps to discover variants, layers, and overall map bounds
    const variants = fs
        .readdirSync(INPUT_DIR, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name);

    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    const scanned = {}; // scanned[variant][layer] = [{ x, y, filePath }, ...]
    const layerSet = new Set();

    for (const variant of variants) {
        scanned[variant] = {};
        const variantDir = path.join(INPUT_DIR, variant);
        const layers = fs
            .readdirSync(variantDir, { withFileTypes: true })
            .filter((d) => d.isDirectory())
            .map((d) => d.name);

        for (const layer of layers) {
            layerSet.add(layer);
            const layerDir = path.join(variantDir, layer);
            const files = fs.readdirSync(layerDir);
            const entries = [];

            for (const file of files) {
                const coords = parseCoords(file);
                if (!coords) continue;

                minX = Math.min(minX, coords.x);
                maxX = Math.max(maxX, coords.x);
                minY = Math.min(minY, coords.y);
                maxY = Math.max(maxY, coords.y);
                entries.push({ ...coords, filePath: path.join(layerDir, file) });
            }
            scanned[variant][layer] = entries;
        }
    }

    const span = Math.max(maxX - minX + 1, maxY - minY + 1);
    const maxNativeZoom = Math.max(1, Math.ceil(Math.log2(span)));
    console.log(`Bounds: X[${minX}..${maxX}] Y[${minY}..${maxY}] -> maxNativeZoom = ${maxNativeZoom}`);

    // Clean previous build output
    fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });

    // 3. Build tile pyramid for every variant & layer
    const manifest = {
        tileWidth: TILE_W,
        tileHeight: TILE_H,
        maxNativeZoom,
        bounds: { minX, maxX, minY, maxY },
        layers: [...layerSet],
        variants: {},
    };

    for (const variant of variants) {
        manifest.variants[variant] = {};

        for (const [layer, entries] of Object.entries(scanned[variant])) {
            manifest.variants[variant][layer] = {};
            const tilePathsByZoom = {}; // z -> Map("x,y" -> filePath)

            // 3a. Native zoom level (Z): convert PNG -> lossless WebP
            const zMaxDir = path.join(OUTPUT_DIR, variant, layer, String(maxNativeZoom));
            fs.mkdirSync(zMaxDir, { recursive: true });
            tilePathsByZoom[maxNativeZoom] = new Map();

            await runBatched(entries, async ({ x, y, filePath }) => {
                const outPath = path.join(zMaxDir, `${x}_${y}.webp`);
                await sharp(filePath).webp({ lossless: true }).toFile(outPath);
                tilePathsByZoom[maxNativeZoom].set(`${x},${y}`, outPath);
            });

            manifest.variants[variant][layer][maxNativeZoom] = [...tilePathsByZoom[maxNativeZoom].keys()];

            // 3b. Downscaled zoom levels (Z-1 down to 0)
            for (let z = maxNativeZoom - 1; z >= 0; z--) {
                const zDir = path.join(OUTPUT_DIR, variant, layer, String(z));
                fs.mkdirSync(zDir, { recursive: true });
                tilePathsByZoom[z] = new Map();

                const childMap = tilePathsByZoom[z + 1];
                const parents = new Map(); // "px,py" -> { px, py }

                for (const key of childMap.keys()) {
                    const [cx, cy] = key.split(',').map(Number);
                    const px = Math.floor(cx / 2);
                    const py = Math.floor(cy / 2);
                    parents.set(`${px},${py}`, { px, py });
                }

                await runBatched([...parents.values()], async ({ px, py }) => {
                    const composites = [];
                    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
                        const cx = 2 * px + dx;
                        const cy = 2 * py + dy;
                        const childPath = childMap.get(`${cx},${cy}`);

                        if (childPath) {
                            composites.push({ input: childPath, left: dx * TILE_W, top: dy * TILE_H });
                        }
                    }

                    const outPath = path.join(zDir, `${px}_${py}.webp`);

                    const kernel = z >= maxNativeZoom - 1
                        ? sharp.kernel.nearest   // crisp 2x downscale near native zoom
                        : sharp.kernel.lanczos3; // (or sharp.kernel.mitchell) smooth overview when zoomed far out

                    await mergeAndDownscale(composites, outPath, kernel);
                    tilePathsByZoom[z].set(`${px},${py}`, outPath);
                });

                manifest.variants[variant][layer][z] = [...tilePathsByZoom[z].keys()];
            }

            console.log(`Built ${variant}/${layer}`);
        }
    }

    fs.writeFileSync(path.join(OUTPUT_DIR, 'manifest.json'), JSON.stringify(manifest));
    console.timeEnd('Built map tiles in');

    fs.copyFileSync(path.join(OUTPUT_DIR, 'completed/base/6', '5_-25.webp'), path.join(OUTPUT_DIR, 'bg.webp'));
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});