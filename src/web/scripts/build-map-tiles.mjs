import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

class InputFile {
    /** @type {Buffer<ArrayBuffer>} */
    image;

    constructor(path, mapMode, layer, x, y) {
        this.path = path;
        this.mapMode = mapMode;
        this.layer = layer;
        this.x = x;
        this.y = y;
    }
}

const inputBaseDir = "../../data/map/layers";
const outputBaseDir = "public/maps";

fs.rmSync(outputBaseDir, {recursive: true, force: true});
fs.mkdirSync(outputBaseDir);

const mapModes = fs.readdirSync(inputBaseDir);

const inputFiles = {};
let minX = Number.MAX_SAFE_INTEGER;
let maxX = Number.MIN_SAFE_INTEGER;
let minY = Number.MAX_SAFE_INTEGER;
let maxY = Number.MIN_SAFE_INTEGER;

for (let mapMode of mapModes) {
    const mapModeInputDir = path.join(inputBaseDir, mapMode);
    const layers = fs.readdirSync(mapModeInputDir);

    inputFiles[mapMode] ??= {};

    for (let layer of layers) {
        const layerInputDir = path.join(mapModeInputDir, layer);

        inputFiles[mapMode][layer] ??= [];

        for (let imageFile of fs.readdirSync(layerInputDir)) {
            if (!/^-?\d+_-?\d+\.png$/.test(imageFile)) continue;
            const basename = imageFile.replace(path.extname(imageFile), "");
            let [x, y] = basename.split("_", 2).map(Number);
            y = -y;

            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;

            inputFiles[mapMode][layer].push(new InputFile(path.join(layerInputDir, imageFile), mapMode, layer, x, y));
        }
    }
}

const width = maxX - minX + 1;
const height = maxY - minY + 1;
console.log(minX, maxX, minY, maxY, width, height);

const squareFitSize = Math.max(width, height);
const maxNativeZoom = Math.ceil(Math.log2(squareFitSize));
console.log(maxNativeZoom);


const jobs = Object.entries(inputFiles).flatMap(([mapMode, layerData]) =>
    Object.entries(layerData).map(([layer, files]) => [mapMode, layer, files]));

await runLimited(jobs, 12, ([mapMode, layer, files]) =>
    buildLayer(mapMode, layer, files, path.join(outputBaseDir, mapMode, layer)));

await sharp(path.join(inputBaseDir, 'completed/base', '-1_06.png')).webp({lossless: true}).toFile(path.join(outputBaseDir, 'bg.webp'));

// SECTION: core logic and utilities

async function buildLayer(mapMode, layer, files, outputDir) {
    const zoomLevelTilesToImages = {};

    fs.mkdirSync(outputDir, {recursive: true});

    for (let file of files) {
        for (let z = 0; z <= maxNativeZoom; z++) {
            const roomsPerTile = 2 ** (maxNativeZoom - z);
            const tileX = Math.floor(file.x / roomsPerTile);
            const tileY = Math.floor(file.y / roomsPerTile);

            (((zoomLevelTilesToImages[z] ??= {})[tileX] ??= {})[tileY] ??= [])
                .push(file);
        }
    }

    const knownSubTiles = {};

    for (let [z, c] of Object.entries(zoomLevelTilesToImages).toReversed()) {
        z = Number(z);
        const zoomLevelOutputDir = path.join(outputDir, z + "");
        fs.mkdirSync(zoomLevelOutputDir);

        for (let [x, d] of Object.entries(c)) {
            for (let [y, f] of Object.entries(d)) {
                x = Number(x);
                y = Number(y);
                /** @type {InputFile[]} */
                const files = f;

                const roomsPerTile = 2 ** (maxNativeZoom - z);
                console.log("creating tile", mapMode, layer, z, x, y, roomsPerTile, ":", files.map(x => x.x + " " + x.y).join(", "));

                // approach 1
                /*for (let file of files) {
                    file.image = await sharp(file.path).resize({width: 640 / roomsPerTile}).toBuffer();
                }

                merged.composite(files.map(file => {
                    return {
                        input: file.image,
                        left: Math.floor((file.x - x * roomsPerTile) * (640 / roomsPerTile)),
                        top: Math.floor((file.y - y * roomsPerTile) * (352 / roomsPerTile)),
                    };
                }))*/

                /** @type {Sharp} */
                let outputImage;

                if (z === maxNativeZoom) {
                    if (files.length !== 1) throw Error("Exactly one image was expected on max native zoom level, but got " + files.length);
                    outputImage = sharp(files[0].path);
                } else {
                    outputImage = sharp({
                        create: {
                            width: 640, height: 352, // 640 * roomsPerTile, height: 352 * roomsPerTile
                            channels: 4,
                            background: {r: 0, g: 0, b: 0, alpha: 0}
                        }
                    });

                    const subTileTl = [x * 2, y * 2];
                    const subTileTr = [subTileTl[0] + 1, subTileTl[1]];
                    const subTileBl = [subTileTl[0], subTileTl[1] + 1];
                    const subTileBr = [subTileTl[0] + 1, subTileTl[1] + 1];

                    const composites = [
                        knownSubTiles[z + 1]?.[subTileTl[0]]?.[subTileTl[1]],
                        knownSubTiles[z + 1]?.[subTileTr[0]]?.[subTileTr[1]],
                        knownSubTiles[z + 1]?.[subTileBl[0]]?.[subTileBl[1]],
                        knownSubTiles[z + 1]?.[subTileBr[0]]?.[subTileBr[1]],
                    ];

                    // z === maxNativeZoom is already nearest by using the source images above.
                    // the ones on the levels above that look better with smoothing imo.
                    const kernel = z === maxNativeZoom - 1 ? sharp.kernel.nearest : sharp.kernel.lanczos3;

                    for (let i = 0; i < composites.length; i++) {
                        if (!composites[i]) continue;
                        composites[i] = {
                            index: i,
                            image: await sharp(composites[i])
                                .resize({width: 640 / 2, kernel})
                                .toBuffer()
                        };
                    }

                    outputImage.composite(composites.filter(x => !!x).map(composite => {
                        return {
                            input: composite.image,
                            left: (composite.index % 2) * 640 / 2,
                            top: Math.floor(composite.index / 2) * 352 / 2,
                        };
                    }))
                }

                const fileOut = path.join(zoomLevelOutputDir, x + "_" + y + ".webp");
                ((knownSubTiles[z] ??= {})[x] ??= {})[y] = fileOut;
                await outputImage.webp({lossless: true}).toFile(fileOut);
            }
        }
    }
}

async function runLimited(items, limit, fn) {
    let next = 0;

    async function worker() {
        while (next < items.length) {
            const item = items[next++];
            await fn(item);
        }
    }

    await Promise.all(Array.from({length: limit}, worker));
}
