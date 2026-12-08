export interface ScrollPlace {
  readonly offset: number;
  readonly content: number;
  readonly viewport: number;
}

export function offsetAfterKeyboard(
  { offset, content, viewport }: ScrollPlace,
  beforeKeyboard: number | undefined,
  bottomInset: number,
): number | undefined {
  const end = content - viewport + bottomInset;
  const floor = beforeKeyboard ?? (end >= 0 ? end : undefined);
  if (floor === undefined) return undefined;
  const settled = Math.max(end, floor);
  return offset - settled >= 1 ? settled : undefined;
}
