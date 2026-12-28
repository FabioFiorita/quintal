import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  backgroundColors,
  hexColor,
  mobileTokenMessage,
  mobileTokenProblems,
  mobileTokens,
  selectedContrastMessage,
  selectedContrastProblems,
  textContrastMessage,
  textContrastProblems,
} from "./mobile-tokens.ts";

const web = `@import "tailwindcss";

@theme inline {
  --font-sans: "Figtree Variable", sans-serif;
  --color-background: var(--background);
  --color-primary: var(--primary);
  --radius-2xl: calc(var(--radius) * 1.8);
}

:root {
  --background: oklch(1 0 0);
  --primary: oklch(0.555 0.163 48.998);
  --radius: 0.875rem;
}

.dark {
  --background: oklch(0.147 0.004 49.3);
  --primary: oklch(0.473 0.137 46.201);
}
`;

const phone = `@import "tailwindcss";
@import "uniwind";

@layer theme {
  :root {
    --radius: 0.875rem;

    @variant light {
      --background: oklch(1 0 0);
      --primary: oklch(0.555 0.163 48.998);
    }

    @variant dark {
      --background: oklch(0.147 0.004 49.3);
      --primary: oklch(0.473 0.137 46.201);
    }
  }
}

@theme inline {
  --color-*: initial;
  --color-background: var(--background);
  --color-primary: var(--primary);
  --radius-2xl: calc(var(--radius) * 1.8);
}

@theme {
  --font-sans: "Figtree";
}
`;

const problems = (source: string) =>
  mobileTokenProblems("apps/tastik/mobile/src/ui/theme.css", source, web).map(
    ({ line, message }) => ({ line, message: message.replace(` ${mobileTokenMessage}`, "") }),
  );

test("reports a utility mapped to a phone-only name or radius", () => {
  expect(
    problems(
      phone
        .replace("--color-primary: var(--primary);", "--color-action: var(--primary);")
        .replace("calc(var(--radius) * 1.8)", "18px"),
    ),
  ).toEqual([
    { line: 23, message: "--color-action (@theme) isn't in the web preset." },
    {
      line: 24,
      message: "--radius-2xl (@theme) is 18px, the web preset has calc(var(--radius) * 1.8).",
    },
  ]);
});

test("reports a shared token that drifts from the web's root value", () => {
  expect(problems(phone.replace("--radius: 0.875rem;", "--radius: 1rem;"))).toEqual([
    { line: 6, message: "--radius (light) is 1rem, the web preset has 0.875rem." },
    { line: 6, message: "--radius (dark) is 1rem, the web preset has 0.875rem." },
  ]);
});

test("reads a preset that uses the device's font, an embedded light theme and no list colours", () => {
  const device = web
    .replace('"Figtree Variable", sans-serif', "-apple-system, sans-serif")
    .replace(":root {", ":root,\n.light {");
  const source = phone
    .replace('"Figtree"', '"System"')
    .replace("--color-primary: var(--primary);", "$&\n  --color-mark-red: var(--mark-red);");
  expect(mobileTokenProblems("apps/tastik/mobile/src/ui/theme.css", source, device)).toEqual([]);
});

test("turns the preset's oklch colours into the hex colours native and browser code read", () => {
  expect(hexColor("oklch(1 0 0)")).toBe("#ffffff");
  expect(hexColor("oklch(0.555 0.163 48.998)")).toBe("#bb4d00");
  expect(() => hexColor("#ffffff")).toThrow("oklch");
});

test("reads the phone theme's light and dark backgrounds", () => {
  expect(backgroundColors(mobileTokens(phone), "src/ui/theme.css")).toEqual({
    light: "#ffffff",
    dark: "#0c0a09",
  });
  expect(() =>
    backgroundColors(
      mobileTokens(phone.replaceAll(/--background: [^;]+;/g, "")),
      "src/ui/theme.css",
    ),
  ).toThrow("The preset in src/ui/theme.css has no light --background.");
});

const phoneTheme = (app: string) =>
  readFileSync(new URL(`../../apps/${app}/mobile/src/ui/theme.css`, import.meta.url), "utf8");

const selectedProblems = (source: string) =>
  selectedContrastProblems("src/ui/theme.css", source).map(({ line, message }) => ({
    line,
    message: message.replace(` ${selectedContrastMessage}`, ""),
  }));

test("reports a dark --selected as dark as the button violet on the dark card and background", () => {
  const capshug = phoneTheme("capshug");
  const line = capshug.split("\n").findIndex((text) => text.includes("--selected: #bba4ff")) + 1;
  expect(selectedProblems(capshug.replace("--selected: #bba4ff", "--selected: #6d3be6"))).toEqual([
    { line, message: "--selected (dark) #6d3be6 is 2.80:1 on --card #1e1730." },
    { line, message: "--selected (dark) #6d3be6 is 3.05:1 on --background #140f21." },
  ]);
});

const textProblems = (source: string) =>
  textContrastProblems("src/ui/theme.css", source).map(({ line, message }) => ({
    line,
    message: message.replace(` ${textContrastMessage}`, ""),
  }));

test("reports a dark background lifted so far that quiet text stops being readable", () => {
  const tastik = phoneTheme("tastik");
  const line =
    tastik.split("\n").findIndex((text) => text.includes("--muted-foreground: oklch(0.714")) + 1;
  const lifted = tastik.replace(
    "--background: oklch(0.185 0.004 49.3)",
    "--background: oklch(0.45 0.004 49.3)",
  );
  expect(textProblems(lifted)).toContainEqual({
    line,
    message: expect.stringMatching(
      /^--muted-foreground \(dark\) oklch\(0\.714 0\.014 41\.2\) is [\d.]+:1 on --background oklch\(0\.45 0\.004 49\.3\)\.$/,
    ),
  });
});
