import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { tabColors } from "./tab-colors.ts";

const theme = readFileSync(new URL("./theme.css", import.meta.url), "utf8");

function block(prelude: string) {
  const start = theme.indexOf(`${prelude} {`);
  if (start === -1) throw new Error(`theme.css has no ${prelude} block.`);
  const end = theme.indexOf("}", start);
  return theme.slice(start, end);
}

function declarations(source: string) {
  return new Map(
    [...source.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [
      name ?? "",
      value?.trim() ?? "",
    ]),
  );
}

const mappings = declarations(block("@theme inline"));

function color(theme: "light" | "dark", variable: string) {
  const reference = /^var\((--[\w-]+)\)$/.exec(mappings.get(variable) ?? "")?.[1];
  const value = reference && declarations(block(`@variant ${theme}`)).get(reference);
  if (!value || !/^#[\da-f]{6}$/i.test(value))
    throw new Error(`${variable} has no #rrggbb value in the ${theme} theme.`);
  return value;
}

function luminance(hex: string) {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((index) => {
    const channel = Number.parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(foreground: string, background: string) {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

test.each(["light", "dark"] as const)(
  "the %s tab bar icons and labels read at 4.5:1 and the selected tab stands out from the others",
  (scheme) => {
    const bar = color(scheme, tabColors.bar);
    const selected = contrast(color(scheme, tabColors.selected), bar);
    const unselected = contrast(color(scheme, tabColors.unselected), bar);
    expect(
      selected,
      `The selected tab's icon and label sit on the tab bar, so they need 4.5:1 like body text. Raise ${tabColors.selected} in the ${scheme} theme of theme.css.`,
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      unselected,
      `The other tabs' icons and labels need 4.5:1 on the tab bar. Adjust ${tabColors.unselected} in the ${scheme} theme of theme.css.`,
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      selected,
      `The selected tab must stand out more than the others, or it reads as the dimmest tab. Give ${tabColors.selected} more contrast on the bar than ${tabColors.unselected} in the ${scheme} theme.`,
    ).toBeGreaterThan(unselected);
  },
);
