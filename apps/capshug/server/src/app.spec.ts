import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import { afterAll, expect, test } from "vitest";
import { createTestApp } from "../testing.ts";
import { openApiDocument } from "./app.ts";

const server = await createTestApp();
afterAll(() => server.dispose());

test("the server answers its health check under /api", async () => {
  const response = await server.fetch("/api/health");
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});

test("paths outside /api are not the server's", async () => {
  expect((await server.fetch("/")).status).toBe(404);
  expect((await server.fetch("/health")).status).toBe(404);
});

test("the committed OpenAPI document matches the routes", async () => {
  const committed = await readFile(new URL("../openapi.json", import.meta.url), "utf8");
  expect(JSON.parse(committed), "Run pnpm openapi:generate").toEqual(openApiDocument());
});
