import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

class InputFile {
    constructor(path, layerOutputDir, mapMode, layer, x, y) {
        this.path = path;
        this.layerOutputDir = layerOutputDir;
        this.mapMode = mapMode;
        this.layer = layer;
        this.x = x;
        this.y = y;
    }

    readImage() {
        return sharp(this.path);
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

    const mapModeOutputDir = path.join(outputBaseDir, mapMode);

    inputFiles[mapMode] ??= {};

    for (let layer of layers) {
        const layerInputDir = path.join(mapModeInputDir, layer);

        const layerOutputDir = path.join(mapModeOutputDir, layer);

        inputFiles[mapMode][layer] ??= [];

        for (let imageFile of fs.readdirSync(layerInputDir)) {
            let [x, y] = imageFile.replace(path.extname(imageFile), "").split("_", 2).map(Number);
            y = -y;

            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;

            inputFiles[mapMode][layer].push(new InputFile(path.join(layerInputDir, imageFile), layerOutputDir, mapMode, layer, x, y));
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
        buildLayer(mapMode, layer, files, path.join(outputBaseDir, mapMode, layer));
    }
}

function buildLayer(mapMode, layer, files, outputDir) {
    return new Promise(() => {
        const zoomLevelTilesToImages = {};

        for (let file of files) {
            for (let z = 0; z <= maxNativeZoom; z++) {
                const roomsPerTile = 2 ** (maxNativeZoom - z);
                const tileX = Math.floor(file.x / roomsPerTile);
                const tileY = Math.floor(file.y / roomsPerTile);

                (((zoomLevelTilesToImages[z] ??= {})[tileX] ??= {})[tileY] ??= [])
                    .push(file);
            }
        }

        for (let [z, c] of Object.entries(zoomLevelTilesToImages)) {
            for (let [x, d] of Object.entries(c)) {
                for (let [y, files] of Object.entries(d)) {
                    console.log(mapMode, layer, z, x, y, ":", files.map(x => x.x + " " + x.y).join(", "));

                    process.exit(0);
                }
            }
        }
    });
}
