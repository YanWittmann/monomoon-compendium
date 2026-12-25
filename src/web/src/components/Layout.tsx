import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useMouseDown } from '../util/useMouseDown.ts';

export default function Layout() {
    const { key } = useLocation();
    const mouseDown = useMouseDown();
    const [seenKey, setSeenKey] = useState(key);
    const [cursorHidden, setCursorHidden] = useState(false);

    // a page change while a button is held, such as a left click with the right button held, hides the cursor until release;
    // adjusted during render rather than in effects, which react supports for a component's own state
    if (key !== seenKey) {
        setSeenKey(key);
        setCursorHidden(mouseDown);
    } else if (cursorHidden && !mouseDown) {
        setCursorHidden(false);
    }

    // block context menu on interaction elements, also on next page when navigated
    useEffect(() => {
        const block = (e: MouseEvent) => {
            if (!e.shiftKey && e.target instanceof Element && e.target.closest("a, button")) e.preventDefault();
        };
        window.addEventListener("contextmenu", block);
        return () => window.removeEventListener("contextmenu", block);
    }, []);
    useEffect(() => {
        if (!cursorHidden) return;
        const block = (e: MouseEvent) => e.preventDefault();
        window.addEventListener("contextmenu", block, { once: true });
        window.addEventListener("mousedown", () => window.removeEventListener("contextmenu", block), { once: true });
    }, [cursorHidden]);

    return (
        <div className={`flex flex-col h-dvh ${mouseDown ? "mouse-down" : ""} ${cursorHidden ? "cursor-hidden" : ""}`}>
            <main className="flex-1 min-h-0 flex flex-col overflow-auto">
                <Outlet/>
            </main>
        </div>
    );
}
