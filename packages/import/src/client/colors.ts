export const paletteColors = [
  "stone",
  "red",
  "orange",
  "amber",
  "green",
  "teal",
  "sky",
  "blue",
  "violet",
  "pink",
] as const;

export type PaletteColor = (typeof paletteColors)[number];

export type PaletteHues = Readonly<Record<Exclude<PaletteColor, "stone">, number>>;

interface Rgb {
  r: number;
  g: number;
  b: number;
}

const appleColors: readonly [string, PaletteColor][] = [
  ["#FF3B30", "red"],
  ["#FF383C", "red"],
  ["#FF9500", "orange"],
  ["#FF8D28", "orange"],
  ["#FFCC00", "amber"],
  ["#34C759", "green"],
  ["#00C7BE", "teal"],
  ["#00C8B3", "teal"],
  ["#30B0C7", "teal"],
  ["#00C3D0", "teal"],
  ["#32ADE6", "sky"],
  ["#00C0E8", "sky"],
  ["#007AFF", "blue"],
  ["#0088FF", "blue"],
  ["#5856D6", "violet"],
  ["#6155F5", "violet"],
  ["#AF52DE", "violet"],
  ["#CB30E0", "violet"],
  ["#FF2D55", "pink"],
  ["#A2845E", "amber"],
  ["#AC7F5E", "amber"],
  ["#8E8E93", "stone"],
];

const appleTolerance = 0.03;
const greyChroma = 0.04;

function linear(channel: number) {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function oklab({ r, g, b }: Rgb) {
  const [lr, lg, lb] = [linear(r), linear(g), linear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

function fromHex(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

const appleLabs = appleColors.map(([hex, color]) => ({ lab: oklab(fromHex(hex)), color }));

export function packedRgba(value: number): Rgb {
  return { r: (value >>> 24) & 255, g: (value >>> 16) & 255, b: (value >>> 8) & 255 };
}

function hueDistance(a: number, b: number) {
  const apart = Math.abs(a - b) % 360;
  return Math.min(apart, 360 - apart);
}

export function nearestPaletteColor(rgb: Rgb, hues: PaletteHues): PaletteColor {
  const lab = oklab(rgb);
  const apple = appleLabs
    .map(({ lab: known, color }) => ({
      color,
      distance: Math.hypot(lab.L - known.L, lab.a - known.a, lab.b - known.b),
    }))
    .sort((x, y) => x.distance - y.distance)[0];
  if (apple && apple.distance <= appleTolerance) return apple.color;
  if (Math.hypot(lab.a, lab.b) < greyChroma) return "stone";
  const hue = ((Math.atan2(lab.b, lab.a) * 180) / Math.PI + 360) % 360;
  const named = Object.entries(hues) as [Exclude<PaletteColor, "stone">, number][];
  return named.sort(([, x], [, y]) => hueDistance(hue, x) - hueDistance(hue, y))[0]![0];
}
