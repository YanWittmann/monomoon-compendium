import fs from 'node:fs';
import path from 'node:path';

export class InputFile {
    constructor(path, x, y, mapMode, layer) {
        this.path = path;
        this.x = x;
        this.y = y;
        this.mapMode = mapMode;
        this.layer = layer;
    }
}

export function parseRoomName(name) {
    const match = /^(-?\d+)_(-?\d+)$/.exec(name);
    if (!match) return null;
    return {x: Number(match[1]), y: -Number(match[2])};
}

export function readInputFiles(inputBaseDir) {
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
                if (path.extname(imageFile) !== ".png") continue;
                const room = parseRoomName(path.basename(imageFile, ".png"));
                if (!room) continue;
                const {x, y} = room;

                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;

                inputFiles[mapMode][layer].push(new InputFile(path.join(layerInputDir, imageFile), x, y, mapMode, layer));
            }
        }
    }

    const width = maxX - minX + 1;
    const height = maxY - minY + 1;
    console.log(minX, maxX, minY, maxY, width, height);

    const squareFitSize = Math.max(width, height);
    const maxNativeZoom = Math.ceil(Math.log2(squareFitSize));
    console.log(maxNativeZoom);

    return {inputFiles, minX, maxX, minY, maxY, width, height, mapManifest: {
            tileWidth: 640,
            tileHeight: 352,
            maxNativeZoom,
            bounds: {minX, maxX, minY, maxY},
            variants: {},
        }};
}

export async function runLimited(items, limit, fn) {
    let next = 0;

    async function worker() {
        while (next < items.length) {
            const item = items[next++];
            await fn(item);
        }
    }

    await Promise.all(Array.from({length: limit}, worker));
}
