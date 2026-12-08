const listEndPadding = 24;

export interface ShownArea {
  readonly scrolled: number;
  readonly frameHeight: number;
  readonly hiddenTop: number;
}

export function offsetToShow(row: { top: number; height: number }, area: ShownArea) {
  const bottom = row.top + row.height;
  if (bottom > area.scrolled + area.frameHeight) {
    return bottom + listEndPadding - area.frameHeight;
  }
  if (row.top < area.scrolled + area.hiddenTop) {
    return Math.max(row.top - area.hiddenTop - listEndPadding, -area.hiddenTop);
  }
  return undefined;
}
