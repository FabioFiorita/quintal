import { glob, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";
import type { DesktopProject } from "./desktop-build.ts";
import { noRuntimeDependencies } from "./desktop-contents.ts";
import {
  builderConfig,
  githubReleases,
  macUpdateProblem,
  releaseFeed,
  releasesProblem,
} from "./desktop-package.ts";

const project: DesktopProject = {
  directory: "/example/desktop",
  product: "example",
  name: "Example App",
  scheme: "example",
  appId: "com.example.app",
  description: "An example.",
  category: { mac: "public.app-category.productivity", linux: "Office" },
  version: "5.0.0",
  servers: {},
};

test("gives no desktop app runtime dependencies for electron-builder to pack", async () => {
  const cwd = resolve(import.meta.dirname, "../..");
  for await (const path of glob("apps/*/desktop/package.json", { cwd })) {
    const manifest = JSON.parse(await readFile(join(cwd, path), "utf8")) as {
      dependencies?: Record<string, string>;
    };
    expect(manifest.dependencies ?? {}, noRuntimeDependencies).toEqual({});
  }
});

test("writes update files that point each version at the product's own release", () => {
  expect(builderConfig(project).publish).toEqual({
    provider: "generic",
    url: "https://github.com/FabioFiorita/quintal/releases/download/example-v${version}",
  });
});

test("updates production and notarized Mac builds from GitHub, and Linux only from a named test list", () => {
  const github = { list: githubReleases, platforms: ["darwin"] };
  expect(releaseFeed({ server: "production" })).toEqual(github);
  expect(releaseFeed({ server: "development", notarize: true })).toEqual(github);
  expect(githubReleases).toBe(
    "https://api.github.com/repos/FabioFiorita/quintal/releases?per_page=100",
  );
  expect(releaseFeed({ server: "development" })).toBeNull();
  expect(
    releaseFeed({ server: "development", releases: "http://127.0.0.1:4000/releases" }),
  ).toEqual({
    list: "http://127.0.0.1:4000/releases",
    platforms: ["darwin", "linux"],
  });
});

test("refuses a test release list in a production or notarized build", () => {
  const releases = "http://127.0.0.1:4000/releases";
  expect(releasesProblem({ server: "development", releases })).toBeUndefined();
  expect(releasesProblem({ server: "production" })).toBeUndefined();
  expect(releasesProblem({ server: "production", releases })).toMatch(
    /would never update\. Package production and notarized builds without --releases\./,
  );
  expect(releasesProblem({ server: "development", notarize: true, releases })).toBeDefined();
});

async function macPackages(files: Record<string, string>) {
  const packages = await mkdtemp(join(tmpdir(), "mac-packages-"));
  for (const [name, text] of Object.entries(files)) await writeFile(join(packages, name), text);
  return packages;
}

const latestMac = (...zips: string[]) =>
  [
    `version: ${project.version}`,
    "files:",
    ...zips.flatMap((zip) => [`  - url: ${zip}`, "    size: 1"]),
  ].join("\n");

test("refuses a Mac package whose update file is missing or doesn't name its one Apple silicon ZIP", async () => {
  const zip = "Example-App-5.0.0-arm64-mac.zip";
  const dmg = "Example-App-5.0.0-arm64.dmg";
  const cases: [Record<string, string>, RegExp | undefined][] = [
    [{ "latest-mac.yml": latestMac(zip), [zip]: "" }, undefined],
    [{ "latest-mac.yml": latestMac(zip, dmg), [zip]: "", [dmg]: "" }, undefined],
    [
      { "latest-mac.yml": latestMac(zip, dmg), [zip]: "" },
      /names Example-App-5\.0\.0-arm64\.dmg, which isn't in/,
    ],
    [{ [zip]: "" }, /latest-mac\.yml is missing\. .* tells everyone they have the latest version/],
    [
      { "latest-mac.yml": latestMac("Example-App-5.0.0-mac.zip") },
      /names Example-App-5\.0\.0-mac\.zip\./,
    ],
    [
      { "latest-mac.yml": latestMac(zip, "Example-App-5.0.0-mac.zip"), [zip]: "" },
      /exactly one Apple silicon ZIP/,
    ],
    [{ "latest-mac.yml": latestMac() }, /and names none\./],
    [
      { "latest-mac.yml": latestMac(zip) },
      /names Example-App-5\.0\.0-arm64-mac\.zip, which isn't in/,
    ],
  ];
  for (const [files, problem] of cases) {
    const packages = await macPackages(files);
    const found = await macUpdateProblem(project, packages);
    if (problem === undefined) expect(found).toBeUndefined();
    else expect(found).toMatch(problem);
    await rm(packages, { recursive: true });
  }
});

test("a beta needs its own Mac channel with the tagged version", async () => {
  const version = `${project.version}-beta.2`;
  const archive = `Example-App-${version}-arm64-mac.zip`;
  const packages = await macPackages({
    "beta-mac.yml": latestMac(archive).replace(
      `version: ${project.version}`,
      `version: ${version}`,
    ),
    [archive]: "",
  });
  try {
    expect(await macUpdateProblem(project, packages, version)).toBeUndefined();
    expect(await macUpdateProblem(project, packages, `${project.version}-beta.3`)).toContain(
      "must describe",
    );
    expect(await macUpdateProblem(project, packages)).toContain("latest-mac.yml is missing");
  } finally {
    await rm(packages, { recursive: true });
  }
});
