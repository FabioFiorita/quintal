import { glob, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";
import { porcelainDesktop } from "../../apps/porcelain/desktop/project.ts";
import { tastikDesktop } from "../../apps/tastik/desktop/project.ts";
import type { DesktopProject } from "./desktop-build.ts";
import { noRuntimeDependencies } from "./desktop-contents.ts";
import {
  builderConfig,
  githubReleases,
  macUpdateProblem,
  provisioningProfile,
  releasesProblem,
  updatesFor,
  versionProblem,
} from "./desktop-package.ts";
import { withWebLinks } from "./mac-signing.ts";

const project: DesktopProject = {
  directory: "/example/desktop",
  product: "example",
  description: "An example.",
  category: { mac: "public.app-category.productivity", linux: "Office" },
  version: "5.0.0",
  apps: {
    production: {
      name: "Example App",
      scheme: "example",
      appId: "com.example.app",
      server: "https://example.com",
    },
    development: {
      name: "Example App Dev",
      scheme: "example-dev",
      appId: "com.example.app.dev",
      server: "https://dev.example.com",
    },
  },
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

test("packages two apps that can be on one Mac, each updating from its own place", () => {
  const download = "https://github.com/FabioFiorita/quintal/releases/download";
  expect(builderConfig(project, "production")).toMatchObject({
    appId: "com.example.app",
    productName: "Example App",
    protocols: [{ schemes: ["example"] }],
    publish: { url: `${download}/example-v\${version}` },
  });
  expect(builderConfig(project, "development")).toMatchObject({
    appId: "com.example.app.dev",
    productName: "Example App Dev",
    protocols: [{ schemes: ["example-dev"] }],
    publish: { url: `${download}/example-dev/` },
  });
  expect(updatesFor("example", { server: "production" })).toEqual({
    from: { releases: githubReleases },
    platforms: ["darwin"],
  });
  expect(updatesFor("example", { server: "development", notarize: true })).toEqual({
    from: { newest: `${download}/example-dev/` },
    platforms: ["darwin"],
  });
  expect(updatesFor("example", { server: "development" })).toBeNull();
});

const appIdIn = (plist: string) =>
  /application-identifier<\/key>\s*<string>([^<]+)/.exec(plist)?.[1];

test("a released Mac app opens its server's web links, with a profile that lets it", async () => {
  const web = {
    ...project,
    apps: {
      ...project.apps,
      production: { ...project.apps.production, webLinksAppId: "com.example.App" },
    },
  };
  const signed = { notarize: true };
  for (const config of [
    builderConfig(web, "production"),
    builderConfig(web, "development", signed),
  ]) {
    expect(config.mac).toMatchObject({ entitlements: "build/entitlements.mac.plist" });
    expect(config.mac).not.toHaveProperty("provisioningProfile");
  }
  expect(builderConfig(web, "production", signed).mac).toMatchObject({
    entitlements: "dist/entitlements.mac.plist",
    entitlementsInherit: "build/entitlements.mac.plist",
    provisioningProfile: "build/production.provisionprofile",
  });
  for (const { directory, apps } of [porcelainDesktop, tastikDesktop]) {
    for (const server of ["production", "development"] as const) {
      const app = apps[server];
      if (!app.webLinksAppId) continue;
      const file = join(directory, provisioningProfile(server));
      const allowed = await readFile(file, "latin1");
      const asked = withWebLinks("<dict></dict>", app);
      expect(asked).toContain(`<string>applinks:${new URL(app.server).host}</string>`);
      expect(appIdIn(allowed), file).toBe(appIdIn(asked));
      expect(allowed, file).toContain("<key>com.apple.developer.associated-domains</key>");
    }
  }
});

test("only the Dev app has a version of its own", () => {
  expect(versionProblem(project, "production", "5.0.0")).toBeUndefined();
  expect(versionProblem(project, "production", "2026.1231.805")).toContain("own version, 5.0.0");
  expect(versionProblem(project, "development", "2026.1231.805")).toBeUndefined();
  expect(versionProblem(project, "development", "2027.0101.0805")).toContain("isn't a version");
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
    const found = await macUpdateProblem(packages, project.version);
    if (problem === undefined) expect(found).toBeUndefined();
    else expect(found).toMatch(problem);
    await rm(packages, { recursive: true });
  }
});
