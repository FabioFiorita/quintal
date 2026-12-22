export interface TouchPoint {
  readonly x: number;
  readonly y: number;
}

const menuWidth = 300;
const edge = 16;
const gap = 26;
const overhang = 28;

export interface MenuPlace {
  readonly side: { readonly left: number } | { readonly right: number };
  readonly level: { readonly top: number } | { readonly bottom: number };
  readonly maxHeight: number;
}

export function menuPlace(
  touch: TouchPoint,
  window: { readonly width: number; readonly height: number },
): MenuPlace {
  const within = (distance: number, size: number, room: number) =>
    Math.max(edge, Math.min(distance, size - room - edge));
  const below = touch.y <= window.height / 2;
  const level = (below ? touch.y : window.height - touch.y) + gap;
  return {
    side:
      touch.x <= window.width / 2
        ? { left: within(touch.x - overhang, window.width, menuWidth) }
        : { right: within(window.width - touch.x - overhang, window.width, menuWidth) },
    level: below ? { top: level } : { bottom: level },
    maxHeight: window.height - level - edge,
  };
}
