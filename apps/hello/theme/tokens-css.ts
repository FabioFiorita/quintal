import { readFile, writeFile } from "node:fs/promises";
import { dark, light, type ColorTokens } from "./tokens.ts";

function declarations(colors: ColorTokens, indent: string) {
  return Object.entries(colors)
    .map(([role, value]) => `${indent}--${role}: ${value};`)
    .join("\n");
}

const expected = `:root {
  color-scheme: light dark;
${declarations(light, "  ")}
}

@media (prefers-color-scheme: dark) {
  :root {
${declarations(dark, "    ")}
  }
}
`;
const file = new URL("./tokens.css", import.meta.url);
if (process.argv.includes("--check")) {
  if ((await readFile(file, "utf8")) !== expected) {
    throw new Error("Theme tokens changed. Run pnpm --filter @hello/theme generate.");
  }
} else {
  await writeFile(file, expected);
}
