import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { accountServers } from "@porcelain/contracts";
import { afterEach, expect, test, vi } from "vitest";
import { dataDirFor, openDataDir, tokenIn } from "./config.ts";
import { temporaryFolder } from "./testing.ts";

afterEach(() => vi.unstubAllEnvs());

test("keeps its data and a private token in its own folder, never in the first Porcelain's", () => {
  const home = temporaryFolder();
  vi.stubEnv("HOME", home);
  const dataDir = openDataDir(undefined);
  expect(dataDir).toBe(join(home, ".porcelain-v2-preview"));
  expect(dataDirFor(undefined, accountServers.production)).toBe(join(home, ".porcelain-v2"));
  const token = tokenIn(dataDir);
  expect(token).toMatch(/^[\w-]{43}$/);
  expect(tokenIn(dataDir)).toBe(token);
  expect(statSync(join(dataDir, "daemon.token")).mode & 0o777).toBe(0o600);
  for (const old of [".porcelain", ".porcelain/data"]) {
    expect(() => openDataDir(join(home, old)), old).toThrow("belongs to the first Porcelain");
  }
  expect(existsSync(join(home, ".porcelain"))).toBe(false);
});
