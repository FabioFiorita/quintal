import { globSync, readFileSync } from "node:fs";
import { matchesGlob, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const ui = fileURLToPath(new URL("./", import.meta.url));
const repository = fileURLToPath(new URL("../../../../../", import.meta.url));

test("Uniwind scans the shared phone screens and parts for class names", () => {
  const theme = readFileSync(new URL("./theme.css", import.meta.url), "utf8");
  const sources = [...theme.matchAll(/^@source "([^"]+)";$/gm)].map(([, pattern]) => pattern ?? "");
  const shared = globSync("packages/*/src/mobile/**/*.{ts,tsx}", { cwd: repository });
  expect(shared.length).toBeGreaterThan(0);
  const missed = shared.filter(
    (file) =>
      !sources.some((pattern) => matchesGlob(relative(ui, `${repository}${file}`), pattern)),
  );
  expect(missed, "Add an @source line to src/ui/theme.css that covers these files").toEqual([]);
});
