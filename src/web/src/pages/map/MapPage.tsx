import { type ReactNode, useState } from "react";
import MapContent from "./MapContent.tsx";
import { MapContextProvider } from "./MapContext.tsx";
import { useMapContext } from "./useMapContext.ts";
import { MAP_TOGGLES, type MapLayerToggleKey } from "./MapLogic.ts";
import HomeButton from "../../components/HomeButton.tsx";
import { onPress } from "../../components/onPress.ts";
import { formatRoomLabel, parseRoomLabel } from "./MapCoords.ts";

const TOGGLE_GROUPS: [string, MapLayerToggleKey[]][] = [
    ["Layers", ["BLOCKS", "STONES", "CREATURES", "DARKNESS"]],
    ["Secret Colours", ["BLUE", "CRIMSON"]],
    ["Display", ["GRID", "GAME_FONT", "ALTERNATES"]],
];

const stitchedUrl = (name: string) => `${import.meta.env.BASE_URL}maps/stitched/${name}.png`;

function Group({ name, children }: { name: string; children: ReactNode }) {
    return <section>
        <h3 className="text-sm uppercase text-neutral-500">{name}</h3>
        <div className="grid grid-cols-2 gap-3">{children}</div>
    </section>;
}

function MapToolbar() {
    const { toggles, toggleToggle, currentRoom, goToRoom } = useMapContext();
    const [roomDraft, setRoomDraft] = useState<string | null>(null);

    return <div className="retro-bar border-b-[3px]">
        <HomeButton/>
        <input value={roomDraft ?? (currentRoom ? formatRoomLabel(currentRoom.x, currentRoom.y) : "")} aria-label="Room"
               className={`retro-input ml-auto h-10 ${toggles.includes("GAME_FONT") ? "game-numbers" : ""}`}
               onFocus={e => e.currentTarget.select()}
               onMouseUp={e => roomDraft === null && e.preventDefault()}
               onChange={e => setRoomDraft(e.target.value)}
               onKeyDown={e => {
                   if (e.key === "Enter") e.currentTarget.blur();
                   if (e.key === "Escape") setRoomDraft(null);
               }}
               onBlur={() => {
                   const room = roomDraft === null ? null : parseRoomLabel(roomDraft);
                   if (room) goToRoom(room);
                   setRoomDraft(null);
               }}/>
        <button {...onPress(() => toggleToggle("MODE_SOLVED"))} className="retro-btn w-[12ch]">
            {toggles.includes("MODE_SOLVED") ? "Solved" : "Unsolved"}
        </button>

        <button popoverTarget="map-options" className="retro-btn">Options</button>
        <div id="map-options" popover="" className="retro-panel">
            {TOGGLE_GROUPS.map(([name, keys]) =>
                <Group key={name} name={name}>
                    {keys.map(key =>
                        <button key={key} {...onPress(() => toggleToggle(key))} aria-pressed={toggles.includes(key)}
                                className={`retro-btn glow-${key.toLowerCase()}`}>
                            {MAP_TOGGLES[key].name}
                        </button>)}
                </Group>)}
        </div>

        <button popoverTarget="map-download" aria-label="Download full maps" className="retro-btn">
            <svg viewBox="0 0 9 9" className="size-5" shapeRendering="crispEdges" fill="currentColor">
                <path d="M3 0h3v3h2v1H7v1H6v1H5v1H4V6H3V5H2V4H1V3h2zM0 8h9v1H0z"/>
            </svg>
        </button>
        <div id="map-download" popover="" className="retro-panel">
            {["unsolved", "solved"].map(mode =>
                <Group key={mode} name={mode}>
                    <a href={stitchedUrl(`${mode}_empty`)} target="_blank" className="retro-btn">Plain</a>
                    <a href={stitchedUrl(`${mode}_full`)} target="_blank" className="retro-btn">All layers</a>
                </Group>)}
        </div>
    </div>;
}

export default function MapPage() {
    return <MapContextProvider>
        <MapToolbar/>
        <div className="flex-1 min-h-0 bg-[#060606]">
            <MapContent/>
        </div>
    </MapContextProvider>;
}
