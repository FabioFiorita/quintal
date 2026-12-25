export function reordered(shown: readonly string[], from: number, to: number): string[] {
  const rest = shown.filter((_, index) => index !== from);
  return [...rest.slice(0, to), ...shown.slice(from, from + 1), ...rest.slice(to)];
}
