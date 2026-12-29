import { globSync, readFileSync } from "node:fs";
import { join, matchesGlob, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { themeTokens } from "@quintal/ui/theme";
import type { TestProject } from "vitest/node";

const repository = fileURLToPath(new URL("../../../", import.meta.url));
const sharedUi = join(repository, "packages/ui/src/mobile");

export function phoneThemeProblems(app: string) {
  const ui = join(app, "src/ui");
  const theme = readFileSync(join(ui, "theme.css"), "utf8");
  const shared = globSync("packages/*/src/mobile/**/*.{ts,tsx}", { cwd: repository });
  const base = readFileSync(join(sharedUi, "base.css"), "utf8");
  const files = globSync("src/**/*.{ts,tsx}", { cwd: app });
  const own = files
    .map((file) => relative(repository, join(app, file)))
    .filter((file) => relative(ui, join(repository, file)).startsWith("../"));
  const colors = files.flatMap(
    (file) => readFileSync(join(app, file), "utf8").match(/--color-[\w-]+/g) ?? [],
  );
  const drawsMarks = /^\s*--mark-/m.test(theme);
  const scans = [
    { css: theme, folder: ui },
    ...(theme.includes('@import "@quintal/ui/mobile/base.css";')
      ? [{ css: base, folder: sharedUi }]
      : []),
  ].flatMap(({ css, folder }) =>
    [...css.matchAll(/^@source "([^"]+)";$/gm)].map(([, pattern = ""]) =>
      relative(repository, join(folder, pattern)),
    ),
  );
  return {
    missingTokens: themeTokens.filter(
      (token) =>
        (drawsMarks || !token.startsWith("--mark-")) &&
        !new RegExp(`(?:^|[\\s;{])${token}\\s*:`, "m").test(theme),
    ),
    unknownColors: [...new Set(colors)].filter(
      (color) => !theme.includes(`${color}:`) && !base.includes(`${color}:`),
    ),
    unscannedFiles: [...shared, ...own].filter(
      (file) => !scans.some((pattern) => matchesGlob(file, pattern)),
    ),
  };
}

export default function checkPhoneTheme({ config }: TestProject) {
  const app = relative(repository, config.root);
  if (!/^apps\/[^/]+\/mobile$/.test(app)) return;
  const { missingTokens, unknownColors, unscannedFiles } = phoneThemeProblems(config.root);
  const problems = [
    ...(missingTokens.length
      ? [
          `Define these theme variables in ${app}/src/ui/theme.css, because @quintal/ui/mobile/base.css and the shared phone screens use them (the list is themeTokens in @quintal/ui/theme): ${missingTokens.join(", ")}.`,
        ]
      : []),
    ...(unknownColors.length
      ? [
          `Use a color that ${app}/src/ui/theme.css or @quintal/ui/mobile/base.css defines. The app reads these, and nothing is drawn with them: ${unknownColors.join(", ")}.`,
        ]
      : []),
    ...(unscannedFiles.length
      ? [
          `Import @quintal/ui/mobile/base.css in ${app}/src/ui/theme.css and keep an @source line there for the app's own files, because Uniwind builds no class names from the files it doesn't scan. These are left out: ${unscannedFiles.join(", ")}.`,
        ]
      : []),
  ];
  if (problems.length) throw new Error(problems.join("\n"));
}
