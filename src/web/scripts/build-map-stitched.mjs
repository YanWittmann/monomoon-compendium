import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import {readInputFiles} from './map-common.mjs';

const inputBaseDir = "../../data/map/layers";
const outputBaseDir = "public/maps/stitched";

const layerOrder = ["base", "blocks_off", "stones_on", "blue", "crimson", "creatures", "creatures_blue", "creatures_crimson", "darkness_off"];

const configurations = {
    completed_empty: {mapMode: "completed", layers: ["base", "blocks_off"]},
    completed_full: {
        mapMode: "completed",
        layers: ["base", "stones_on", "darkness_off", "blue", "crimson", "creatures"]
    },
    fresh_empty: {mapMode: "fresh", layers: ["base", "blocks_off"]},
    fresh_full: {mapMode: "fresh", layers: ["base", "stones_on", "darkness_off", "blue", "crimson", "creatures"]},
};

fs.rmSync(outputBaseDir, {recursive: true, force: true});
fs.mkdirSync(outputBaseDir, {recursive: true});

const background = await buildRoomImage(path.join(inputBaseDir, 'completed/base', '-1_06.png'), []);

const {
    inputFiles,
    minX, maxX, minY, maxY,
    width, height,
    /** @type {TileConfig} */ mapManifest
} = readInputFiles(inputBaseDir);

const inputFilesByCoordinate = {};
Object.entries(inputFiles).flatMap(([mapMode, layerData]) =>
    Object.entries(layerData).map(([layer, files]) => {
        for (let file of files) {
            (inputFilesByCoordinate[file.x + "_" + file.y] ??= []).push(file);
        }
    }));

for (let /** @type {InputFile[]} */ files of Object.values(inputFilesByCoordinate)) {
    files.sort((a, b) => layerOrder.indexOf(a.layer) - layerOrder.indexOf(b.layer));
}

for (let [name, config] of Object.entries(configurations)) {
    const canvas = Buffer.alloc(width * mapManifest.tileWidth * height * mapManifest.tileHeight * 3);

    for (let x = minX; x <= maxX; x++) {
        for (let y = minY; y <= maxY; y++) {
            if (inputFilesByCoordinate[x + "_" + y]) continue;
            pasteImageOntoCanvas(canvas, background, x, y);
        }
    }

    for (let /** @type {[string, InputFile[]]} */ [coordinates, files] of Object.entries(inputFilesByCoordinate)) {
        const [x, y] = coordinates.split("_", 2).map(Number);
        files = files
            .filter(a => config.layers.includes(a.layer))
            .filter(a => config.mapMode === a.mapMode);

        const baseRoom = files.find(a => a.layer === "base")?.path ?? path.join(inputBaseDir, 'completed/base', '-1_06.png');
        const remainingLayers = files.filter(a => a.layer !== "base");

        const roomImage = await buildRoomImage(baseRoom, remainingLayers.map(a => a.path));
        pasteImageOntoCanvas(canvas, roomImage, x, y);
    }

    await sharp(canvas, {
        raw: {width: width * mapManifest.tileWidth, height: height * mapManifest.tileHeight, channels: 3},
        limitInputPixels: false,
    })
        .png({compressionLevel: 6})
        .toFile(path.join(outputBaseDir, name + ".png"));
}


async function buildRoomImage(baseImageFile, furtherLayerFiles) {
    return await sharp(baseImageFile)
        .composite(furtherLayerFiles.map(file => ({input: file})))
        .removeAlpha() // final image will not have transparency, and buffer expects 3 channels
        .raw() // in order to paste it onto the full canvas
        .toBuffer();
}

function pasteImageOntoCanvas(canvas, roomImage, x, y) {
    const roomRowBytes = mapManifest.tileWidth * 3;
    const canvasRowBytes = width * roomRowBytes;
    const offset = (y - minY) * mapManifest.tileHeight * canvasRowBytes + (x - minX) * roomRowBytes;

    for (let row = 0; row < mapManifest.tileHeight; row++) {
        roomImage.copy(canvas, offset + row * canvasRowBytes, row * roomRowBytes, (row + 1) * roomRowBytes);
    }
}
