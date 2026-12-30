export type MapMode = "unsolved" | "solved";

export interface MapLayer {
    id: string;
    name: string;
}

export type MapLayerKey =
    | "BASE"
    | "BLOCKS_OFF"
    | "STONES_ON"
    | "BLUE"
    | "CRIMSON"
    | "CREATURES"
    | "CREATURES_BLUE"
    | "CREATURES_CRIMSON"
    | "DARKNESS_OFF";

export const MAP_LAYERS: { [K in MapLayerKey]: MapLayer; } = {
    BASE: { id: 'base', name: "Base" },
    BLOCKS_OFF: { id: 'blocks_off', name: "Blocks" },
    STONES_ON: { id: 'stones_on', name: "Repel Stones" },
    BLUE: { id: 'blue', name: "Blue" },
    CRIMSON: { id: 'crimson', name: "Crimson" },
    CREATURES: { id: 'creatures', name: "Creatures" },
    CREATURES_BLUE: { id: 'creatures_blue', name: "Creatures Blue" },
    CREATURES_CRIMSON: { id: 'creatures_crimson', name: "Creatures Crimson" },
    DARKNESS_OFF: { id: 'darkness_off', name: "Hidden Passages" },
};

export interface MapLayerToggle {
    name: string;
}

export type MapLayerToggleKey =
    | "MODE_SOLVED"
    | "BLOCKS"
    | "STONES"
    | "BLUE"
    | "CRIMSON"
    | "CREATURES"
    | "DARKNESS"
    | "GRID"
    | "GAME_FONT"
    | "ALTERNATES";

export const MAP_TOGGLES: { [K in MapLayerToggleKey]: MapLayerToggle; } = {
    MODE_SOLVED: { name: "Solved" },
    BLOCKS: { name: "Blocks" },
    STONES: { name: "Repel Stones" },
    BLUE: { name: "Blue" },
    CRIMSON: { name: "Crimson" },
    CREATURES: { name: "Creatures" },
    DARKNESS: { name: "Hidden Passages" },
    GRID: { name: "Room Grid" },
    GAME_FONT: { name: "Game Font" },
    ALTERNATES: { name: "Alternates" },
};

export function determineActiveLayers(toggles: MapLayerToggleKey[]): MapLayerKey[] {
    const layers = new Set<MapLayerKey>(['BASE']);

    if (!toggles.includes('BLOCKS')) layers.add('BLOCKS_OFF');
    if (toggles.includes('STONES')) layers.add('STONES_ON');
    if (toggles.includes('BLUE')) layers.add('BLUE');
    if (toggles.includes('CRIMSON')) layers.add('CRIMSON');
    if (toggles.includes('DARKNESS')) layers.add('DARKNESS_OFF');

    if (toggles.includes('CREATURES')) {
        if (toggles.includes('CRIMSON')) layers.add('CREATURES_CRIMSON');
        if (toggles.includes('BLUE')) layers.add('CREATURES_BLUE');
        layers.add('CREATURES');
    }

    return Array.from(layers);
}

export function determineMapMode(toggles: MapLayerToggleKey[]): MapMode {
    if (toggles.includes("MODE_SOLVED")) return "solved";
    return "unsolved";
}
