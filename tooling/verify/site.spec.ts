import { access, mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { apps } from "../../.agents/skills/verify-site/cli.ts";
import { buildSite } from "./site.ts";

const stateRoot = join(import.meta.dirname, "../../.verify");
let directory: string;

beforeEach(async () => {
  await mkdir(stateRoot, { recursive: true });
  directory = await mkdtemp(join(stateRoot, "site-build-"));
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

// On 8 Dec 2026 the Tastik site build for a verify run grew past 21 GB and took the machine down.
// It now builds within its memory cap, so a runaway fails here instead of on the machine.
test.each(Object.entries(apps))(
  "the %s site builds for a verify run within its memory cap",
  async (name, app) => {
    const outDir = join(directory, "dist");
    await buildSite(app, outDir, `the ${name} site build`);
    await expect(access(join(outDir, "index.html"))).resolves.toBeUndefined();
  },
);
