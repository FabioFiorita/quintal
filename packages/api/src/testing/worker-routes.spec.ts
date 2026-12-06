import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, expect, test } from "vitest";
import { workerEnvironments } from "./worker-routes.ts";

const folders: string[] = [];
afterEach(async () => {
  await Promise.all(folders.splice(0).map((folder) => rm(folder, { recursive: true })));
});

async function server(config: object) {
  const folder = await mkdtemp(join(tmpdir(), "worker-routes-"));
  folders.push(folder);
  await writeFile(join(folder, "wrangler.jsonc"), JSON.stringify(config));
  return Object.fromEntries(
    workerEnvironments(pathToFileURL(join(folder, "src.ts")).href).map((environment) => [
      environment.env,
      environment,
    ]),
  );
}

const base = { name: "example", main: "src/worker.ts", compatibility_date: "2026-11-29" };

test("a custom domain sends every path to the Worker when there are no static assets", async () => {
  const { development } = await server({
    ...base,
    env: { development: { routes: [{ pattern: "dev.example.com", custom_domain: true }] } },
  });
  expect(development?.hosts).toEqual(["dev.example.com"]);
  expect(development?.answers("dev.example.com", "/.well-known/thing")).toBe(true);
  expect(development?.answers("other.example.com", "/.well-known/thing")).toBe(false);
});

test("with static assets, only the paths in run_worker_first reach the Worker", async () => {
  const { development } = await server({
    ...base,
    assets: {
      directory: "./dist",
      not_found_handling: "single-page-application",
      run_worker_first: ["/api/*", "!/api/static/*"],
    },
    env: { development: { routes: [{ pattern: "dev.example.com", custom_domain: true }] } },
  });
  expect(development?.answers("dev.example.com", "/api/health")).toBe(true);
  expect(development?.answers("dev.example.com", "/api/static/logo.png")).toBe(false);
  expect(development?.answers("dev.example.com", "/.well-known/thing")).toBe(false);
});

test("zone routes send only the paths they name to the Worker", async () => {
  const { production } = await server({
    ...base,
    env: {
      production: {
        routes: [
          { pattern: "example.com/api/*", zone_name: "example.com" },
          { pattern: "example.com/.well-known/thing", zone_name: "example.com" },
        ],
      },
    },
  });
  expect(production?.hosts).toEqual(["example.com"]);
  expect(production?.answers("example.com", "/api/health")).toBe(true);
  expect(production?.answers("example.com", "/.well-known/thing")).toBe(true);
  expect(production?.answers("example.com", "/.well-known/other")).toBe(false);
});
