import { useEffect, useState } from "react";
import HomeButton from "../../components/HomeButton.tsx";
import { onPress } from "../../components/onPress.ts";

export type BookLook = "normal" | "blue" | "crimson";

export interface BookPageSide {
    page: number | null;
    name: string;
}

export interface BookSpreadVersion {
    file: string;
    look: BookLook;
    state?: "solved" | "unsolved";
}

export interface BookSpread {
    left: BookPageSide | null;
    right: BookPageSide | null;
    versions: BookSpreadVersion[];
}

const LOOKS: BookLook[] = ["normal", "blue", "crimson"];

const url = (file: string) => `${import.meta.env.BASE_URL}book/${file}`;
const pagesOf = (spread: BookSpread) => [spread.left?.page, spread.right?.page].filter(p => p != null);
const labelOf = (spreads: BookSpread[], i: number) => pagesOf(spreads[i]).join("-") || (i === 0 ? "Front" : "Back");
const nameOf = (side: BookPageSide | null) => side?.name.replaceAll("_", " ");

export default function BookPage() {
    const [spreads, setSpreads] = useState<BookSpread[]>([]);
    const [index, setIndex] = useState(0);
    const [look, setLook] = useState<BookLook>("normal");
    const [solved, setSolved] = useState(false);
    const goTo = (i: number) => setIndex(Math.max(0, Math.min(spreads.length - 1, i)));

    // preload images
    useEffect(() => {
        fetch(url("pages.json")).then(res => res.json()).then((data: BookSpread[]) => {
            setSpreads(data);
            data.forEach(spread => spread.versions.forEach(v => new Image().src = url(v.file)));
        });
    }, []);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const delta = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
            if (delta && !(e.target instanceof HTMLInputElement)) {
                setIndex(i => Math.max(0, Math.min(spreads.length - 1, i + delta)));
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [spreads]);

    const spread = spreads[index];
    const state = solved ? "solved" : "unsolved";
    const matchesState = (v: BookSpread["versions"][number]) => !v.state || v.state === state;
    const version = spread && (spread.versions.find(v => v.look === look && matchesState(v)) ?? spread.versions.find(matchesState));
    const label = spread ? labelOf(spreads, index) : "";

    return <div className="flex-1 min-h-0 flex flex-col bg-neutral-900">
        <div className="retro-bar grid grid-cols-[1fr_auto_1fr] justify-items-start border-b-[3px]">
            <HomeButton/>
            {spread && <div className="flex gap-3">
                <button {...onPress(() => setLook(LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length]))}
                        className={`retro-btn w-[10ch] glow-${look} ${spread.versions.some(v => v.look === look) ? "" : "unavailable"}`}>
                    {look}
                </button>
                <button {...onPress(() => setSolved(!solved))} aria-pressed={solved}
                        className={`retro-btn ${spread.versions.some(v => v.state) ? "" : "unavailable"}`}>
                    Solved
                </button>
            </div>}
        </div>

        {version ? <>
            <img src={url(version.file)} alt={label} draggable={false}
                 onClick={e => {
                     const rect = e.currentTarget.getBoundingClientRect();
                     goTo(index + (e.clientX < rect.left + rect.width / 2 ? -1 : 1));
                 }}
                 className="flex-1 min-h-0 w-full p-4 object-contain cursor-pointer select-none [image-rendering:pixelated]"/>

            <div className="retro-bar grid grid-cols-[1fr_auto_1fr] border-t-[3px]">
                <span className="self-center truncate">{nameOf(spread.left)}</span>
                <div className="flex gap-3">
                    <button className="retro-btn" disabled={index === 0} onClick={() => goTo(index - 1)}>‹</button>
                    <input key={label} defaultValue={label} className="retro-input"
                           onKeyDown={e => e.key === "Enter" && e.currentTarget.blur()}
                           onBlur={e => {
                               const found = spreads.findIndex(s => pagesOf(s).includes(parseInt(e.target.value)));
                               const target = found === -1 ? index : found;
                               setIndex(target);
                               e.target.value = labelOf(spreads, target);
                           }}/>
                    <span className="self-center pr-1">/ {Math.max(...spreads.flatMap(pagesOf))}</span>
                    <button className="retro-btn" disabled={index === spreads.length - 1} onClick={() => goTo(index + 1)}>›</button>
                </div>
                <span className="self-center truncate text-right">{nameOf(spread.right)}</span>
            </div>
        </> : <p className="m-auto text-white uppercase">Loading content...</p>}
    </div>;
}
