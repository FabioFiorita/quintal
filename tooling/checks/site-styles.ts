import { globSync, readFileSync } from "node:fs";
import { dirname, join, matchesGlob, relative } from "node:path";
import { fileURLToPath } from "node:url";

/** The parts of its web app a product's site shows that no `@source` line of the site covers. */
export function partsWithoutStyles(product: string, files: ReadonlyMap<string, string>): string[] {
  const web = `apps/${product}/web`;
  const sheet = `apps/${product}/site/src/styles/site.css`;
  const covered = [...(files.get(sheet) ?? "").matchAll(/@source "([^"]+)"/g)].map(([, glob]) =>
    join(dirname(sheet), glob!),
  );
  const { exports } = JSON.parse(files.get(`${web}/package.json`) ?? '{"exports":{}}') as {
    exports: Record<string, string>;
  };
  const shown = new Set<string>();
  const show = (path: string) => {
    if (shown.has(path)) return;
    shown.add(path);
    for (const [, next] of (files.get(path) ?? "").matchAll(/from "(\.[^"]+\.tsx?)"/g))
      show(join(dirname(path), next!));
  };
  const entry = new RegExp(`from "@${product}/web/([^"]+)"`, "g");
  for (const [path, source] of files)
    if (path.startsWith(`apps/${product}/site/`))
      for (const [, name] of source.matchAll(entry)) show(join(web, exports[`./${name}`]!));
  return [...shown].filter(
    (path) => path.endsWith(".tsx") && !covered.some((glob) => matchesGlob(path, glob)),
  );
}

if (import.meta.main) {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  for (const site of globSync("apps/*/site", { cwd: root })) {
    const product = site.split("/")[1]!;
    const paths = globSync(
      `apps/${product}/{site/src/**/*.{astro,css,ts,tsx},web/src/**/*.{ts,tsx},web/package.json}`,
      { cwd: root },
    );
    const files = new Map(paths.map((path) => [path, readFileSync(join(root, path), "utf8")]));
    const styles = `${site}/src/styles`;
    for (const path of partsWithoutStyles(product, files)) {
      console.error(
        `${styles}/site.css: ${path} shows on the site without its styles. Add it to an @source line: @source "${relative(styles, path)}";`,
      );
      process.exitCode = 1;
    }
  }
}
