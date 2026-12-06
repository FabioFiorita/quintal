import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { contrastRatio, mobileTokens } from "../../../../../tooling/lint/mobile-tokens.ts";
import { tabColors } from "./tab-colors.ts";

const tokens = mobileTokens(readFileSync(new URL("./theme.css", import.meta.url), "utf8"));

function color(theme: "light" | "dark", variable: string) {
  const reference = /^var\((--[\w-]+)\)$/.exec(tokens.mappings.get(variable)?.value ?? "")?.[1];
  const value = reference && tokens[theme].get(reference)?.value;
  if (!value) throw new Error(`${variable} has no value in the ${theme} theme.`);
  return value;
}

test.each(["light", "dark"] as const)(
  "the %s tab bar icons and labels read at 4.5:1 and the selected tab stands out from the others",
  (scheme) => {
    const bar = color(scheme, tabColors.bar);
    const selected = contrastRatio(color(scheme, tabColors.selected), bar);
    const unselected = contrastRatio(color(scheme, tabColors.unselected), bar);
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
