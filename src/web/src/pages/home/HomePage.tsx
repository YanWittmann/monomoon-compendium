import { Link } from "react-router-dom";
import { useMouseDown } from "../../util/useMouseDown.ts";

const SECTIONS = [
    { name: "Map", to: "/map" },
    { name: "Book", to: "/book" },
];

export default function HomePage() {
    const mouseDown = useMouseDown();

    const moonTexture = `${import.meta.env.BASE_URL}textures/moon/${mouseDown ? "moon_1_bright" : "moon_0_normal"}.png`;
    const shadowColorVarName = mouseDown ? "--color-game-blue" : "--color-game-moon";

    return (
        <section className="flex flex-col gap-4 p-4 sm:p-8 flex-1 text-white"
                 style={{ backgroundImage: `url(${import.meta.env.BASE_URL}maps/layers/bg.webp)` }}>
            <div className="flex flex-col items-center gap-8 mt-[10%]">
                <div className="flex flex-row gap-2 items-center">
                    <img src={moonTexture} width="50" height="50"
                         style={{imageRendering: "pixelated"}}/>
                    <h1 className={`text-4xl [text-shadow:0_-2px_0_var(${shadowColorVarName}),0_2px_0_var(${shadowColorVarName})]`}>MONOMOON</h1>
                </div>
                <p className="text-center">This page contains full game spoilers!</p>
                <nav className="grid sm:grid-cols-2 gap-6 max-w-4xl mt-2">
                    {SECTIONS.map(section =>
                        <Link key={section.name} to={section.to} className="retro-btn">
                            {section.name}
                        </Link>)}
                </nav>
            </div>
            <footer className="mt-auto">
                <p>Code on <a href="TODO" className="underline">GitHub</a> | Created by Yan Wittmann</p>
                <p><a href="https://www.gentlegiantgames.com/" className="underline">MONOMOON</a> is property of Gentle
                    Giant Games</p>
            </footer>
        </section>
    );
}
