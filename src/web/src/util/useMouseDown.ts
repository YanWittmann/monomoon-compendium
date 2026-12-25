import { useEffect, useState } from "react";

/**
 * Tracks whether any mouse button is currently held down anywhere on the page.
 * Uses mouse events rather than pointer events: a second button pressed while another is held fires no pointerdown, but always a mousedown.
 * Listens in the capture phase, so elements that stop propagation still count.
 * @return true while at least one mouse button is held down
 */
export function useMouseDown() {
    const [down, setDown] = useState(false);

    useEffect(() => {
        // buttons lists every button still held after this event, so it covers presses and releases alike
        const update = (e: MouseEvent) => setDown(e.buttons !== 0);
        // releasing outside the window or switching tabs never sends mouseup, so that counts as release too
        const release = () => setDown(false);

        window.addEventListener("mousedown", update, true);
        window.addEventListener("mouseup", update, true);
        window.addEventListener("blur", release);
        return () => {
            window.removeEventListener("mousedown", update, true);
            window.removeEventListener("mouseup", update, true);
            window.removeEventListener("blur", release);
        };
    }, []);

    return down;
}
