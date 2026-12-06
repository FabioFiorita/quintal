import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { contrastRatio, mobileTokens } from "../../../../../../tooling/lint/mobile-tokens.ts";
import { chartTones } from "../../ui/chart-tones.ts";
import { outcomeKinds } from "./report-wording.ts";

const tokens = mobileTokens(readFileSync(new URL("../../ui/theme.css", import.meta.url), "utf8"));

function color(theme: "light" | "dark", variable: string) {
  const name = tokens.mappings.get(variable)?.value ?? variable;
  const reference = /^var\((--[\w-]+)\)$/.exec(name)?.[1] ?? name;
  const value = tokens[theme].get(reference)?.value;
  if (!value) throw new Error(`${variable} has no value in the ${theme} theme.`);
  return value;
}

function outcomeColor(theme: "light" | "dark", key: (typeof outcomeKinds)[number]["key"]) {
  const kind = outcomeKinds.find((outcome) => outcome.key === key);
  if (!kind) throw new Error(`No chart tone for ${key}.`);
  return {
    variable: chartTones[kind.tone].variable,
    value: color(theme, chartTones[kind.tone].variable),
  };
}

function oklab(hex: string) {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((index) => {
    const channel = Number.parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ] as const;
}

function distance(first: string, second: string) {
  const [a, b] = [oklab(first), oklab(second)];
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

test.each(["light", "dark"] as const)(
  "in the %s theme the Skipped chart tone reads at 4.5:1 and stays apart from On time",
  (theme) => {
    const skipped = outcomeColor(theme, "skipped");
    const onTime = outcomeColor(theme, "onTime");
    for (const surface of ["--color-card", "--color-background"]) {
      expect(
        contrastRatio(skipped.value, color(theme, surface)),
        `Skipped bars, slices and the legend swatch sit on ${surface}, so they need 4.5:1. Adjust ${skipped.variable} in the ${theme} theme of theme.css.`,
      ).toBeGreaterThanOrEqual(4.5);
    }
    expect(
      distance(skipped.value, onTime.value),
      `On time (${onTime.value}) and Skipped (${skipped.value}) blend together in stacked bars and donuts. Keep Skipped a neutral grey at least 0.15 apart in OKLab from ${onTime.variable} in the ${theme} theme of theme.css.`,
    ).toBeGreaterThanOrEqual(0.15);
  },
);
