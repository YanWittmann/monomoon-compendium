import type { MouseEvent, PointerEvent } from "react";

/**
 * Button handlers that run the action on press down, so toggles change colour the moment they press in.
 * Keyboard activation still arrives as a click, which reports no pointer clicks in detail.
 * @param action what the button does
 * @return the props to spread onto the button
 */
export const onPress = (action: () => void) => ({
    onPointerDown: (e: PointerEvent) => e.button === 0 && action(),
    onClick: (e: MouseEvent) => e.detail === 0 && action(),
});
