import { useEffect, useState } from "react";

/**
 * Tracks whether the primary mouse button, or a finger or pen, is currently held down anywhere on the page.
 * Listens in the capture phase, so elements that stop propagation still count.
 * @return true while the pointer is held down
 */
export function useMouseDown() {
    const [down, setDown] = useState(false);

    useEffect(() => {
        const press = (e: PointerEvent) => e.button === 0 && setDown(true);
        // releasing outside the window or switching tabs never sends pointerup, so those count as release too
        const release = () => setDown(false);

        window.addEventListener("pointerdown", press, true);
        window.addEventListener("pointerup", release, true);
        window.addEventListener("pointercancel", release, true);
        window.addEventListener("blur", release);
        return () => {
            window.removeEventListener("pointerdown", press, true);
            window.removeEventListener("pointerup", release, true);
            window.removeEventListener("pointercancel", release, true);
            window.removeEventListener("blur", release);
        };
    }, []);

    return down;
}
