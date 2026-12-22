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
            let [x, y] = imageFile.replace(path.extname(imageFile), "").split("_", 2).map(Number);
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

let squareFitSize = Math.max(width, height);
const maxNativeZoom = Math.ceil(Math.log2(squareFitSize));
console.log(maxNativeZoom);


for (const [mapMode, layerData] of Object.entries(inputFiles)) {
    for (const [layer, files] of Object.entries(layerData)) {
        await buildLayer(mapMode, layer, files, path.join(outputBaseDir, mapMode, layer));
    }
}

let test = 10;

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
        const zoomLevelOutputDir = path.join(outputDir, z);
        fs.mkdirSync(zoomLevelOutputDir);

        for (let [x, d] of Object.entries(c)) {
            for (let [y, f] of Object.entries(d)) {
                /** @type {InputFile[]} */
                const files = f;

                const roomsPerTile = 2 ** (maxNativeZoom - z);
                console.log(mapMode, layer, z, x, y, roomsPerTile, ":", files.map(x => x.x + " " + x.y).join(", "));

                const merged = sharp({
                    create: {
                        width: 640, height: 352, // 640 * roomsPerTile, height: 352 * roomsPerTile
                        channels: 4,
                        background: {r: 0, g: 0, b: 0, alpha: 0}
                    }
                });

                for (let file of files) {
                    file.image = await sharp(file.path).resize({width: 640 / roomsPerTile}).toBuffer();
                }

                merged.composite(files.map(file => {
                    return {
                        input: file.image,
                        left: Math.floor((file.x - x * roomsPerTile) * (640 / roomsPerTile)),
                        top: Math.floor((file.y - y * roomsPerTile) * (352 / roomsPerTile)),
                    };
                }))

                const fileOut = path.join(zoomLevelOutputDir, x + "_" + y + ".webp");
                (((knownSubTiles[z] ??= {})[x] ??= {})[y] ??= []).push(fileOut);
                await merged.webp({lossless: true}).toFile(fileOut);

                if (--test <= 0) process.exit(0);
                break;
            }
            break;
        }
    }
}
