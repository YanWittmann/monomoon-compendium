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

// 9x9 pixel icons, shown in place of button text on narrow screens
const GEAR_ICON = "M0 0h1v1H0zM4 0h1v1H4zM8 0h1v1H8z"
    + "M1 1h1v1H1zM3 1h3v1H3zM7 1h1v1H7z"
    + "M2 2h1v1H2zM6 2h1v1H6z"
    + "M1 3h1v1H1zM3 3h3v1H3zM7 3h1v1H7z"
    + "M0 4h2v1H0zM3 4h1v1H3zM5 4h1v1H5zM7 4h2v1H7z"
    + "M1 5h1v1H1zM3 5h3v1H3zM7 5h1v1H7z"
    + "M2 6h1v1H2zM6 6h1v1H6z"
    + "M1 7h1v1H1zM3 7h3v1H3zM7 7h1v1H7z"
    + "M0 8h1v1H0zM4 8h1v1H4zM8 8h1v1H8z";
const CHECK_ICON = "M8 1h1v1H8zM7 2h2v1H7zM6 3h2v1H6zM0 4h1v1H0zM5 4h2v1H5zM0 5h2v1H0zM4 5h2v1H4zM1 6h4v1H1zM2 7h2v1H2z";
const CROSS_ICON = "M0 1h2v1H0zM7 1h2v1H7z"
    + "M1 2h2v1H1zM6 2h2v1H6z"
    + "M2 3h2v1H2zM5 3h2v1H5z"
    + "M3 4h3v1H3z"
    + "M2 5h2v1H2zM5 5h2v1H5z"
    + "M1 6h2v1H1zM6 6h2v1H6z"
    + "M0 7h2v1H0zM7 7h2v1H7z";

function PixelIcon({ path, className }: { path: string; className?: string }) {
    return <svg viewBox="0 0 9 9" className={`size-5 ${className ?? ""}`} shapeRendering="crispEdges" fill="currentColor">
        <path d={path}/>
    </svg>;
}

const stitchedUrl =(name: string) => `${import.meta.env.BASE_URL}maps/stitched/${name}.png`;

function Group({ name, children }: { name: string; children: ReactNode }) {
    return <section>
        <h3 className="text-sm uppercase text-neutral-500">{name}</h3>
        <div className="grid grid-cols-2 gap-3">{children}</div>
    </section>;
}

function MapToolbar() {
    const { toggles, toggleToggle, currentRoom, goToRoom } = useMapContext();
    const [roomDraft, setRoomDraft] = useState<string | null>(null);
    const solved = toggles.includes("MODE_SOLVED");
    const solvedLabel = solved ? "Solved" : "Unsolved";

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
        <button {...onPress(() => toggleToggle("MODE_SOLVED"))} aria-label={solvedLabel} className="retro-btn min-[30rem]:w-[12ch]">
            <span className="max-[30rem]:hidden">{solvedLabel}</span>
            <PixelIcon path={solved ? CHECK_ICON : CROSS_ICON} className="min-[30rem]:hidden"/>
        </button>

        <button popoverTarget="map-options" aria-label="Options" className="retro-btn">
            <span className="max-sm:hidden">Options</span>
            <PixelIcon path={GEAR_ICON} className="sm:hidden"/>
        </button>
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
