import { globSync, readFileSync } from "node:fs";
import { join, matchesGlob, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { themeTokens } from "@quintal/ui/theme";
import type { TestProject } from "vitest/node";

const repository = fileURLToPath(new URL("../../../", import.meta.url));

export function phoneThemeProblems(app: string) {
  const ui = join(app, "src/ui");
  const theme = readFileSync(join(ui, "theme.css"), "utf8");
  const sources = [...theme.matchAll(/^@source "([^"]+)";$/gm)].map(([, pattern]) => pattern ?? "");
  const shared = globSync("packages/*/src/mobile/**/*.{ts,tsx}", { cwd: repository });
  return {
    missingTokens: themeTokens.filter(
      (token) => !new RegExp(`(?:^|[\\s;{])${token}\\s*:`, "m").test(theme),
    ),
    unscannedFiles: shared.filter(
      (file) =>
        !sources.some((pattern) => matchesGlob(relative(ui, join(repository, file)), pattern)),
    ),
  };
}

export default function checkPhoneTheme({ config }: TestProject) {
  const app = relative(repository, config.root);
  if (!/^apps\/[^/]+\/mobile$/.test(app)) return;
  const { missingTokens, unscannedFiles } = phoneThemeProblems(config.root);
  const problems = [
    ...(missingTokens.length
      ? [
          `Define these theme variables in ${app}/src/ui/theme.css, because the shared phone screens and parts from @quintal/*/mobile use them (the list is themeTokens in @quintal/ui/theme): ${missingTokens.join(", ")}.`,
        ]
      : []),
    ...(unscannedFiles.length
      ? [
          `Add an @source line to ${app}/src/ui/theme.css that covers these shared phone files, or Uniwind won't build their class names: ${unscannedFiles.join(", ")}.`,
        ]
      : []),
  ];
  if (problems.length) throw new Error(problems.join("\n"));
}
