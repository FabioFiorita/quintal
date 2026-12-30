import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { breakingChanges } from "./old-apps.ts";

interface Answer {
  readonly fields: Readonly<Record<string, unknown>>;
  readonly errors?: readonly string[];
}

let folder = "";
beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), "old-apps-"));
});
afterAll(() => rmSync(folder, { recursive: true }));

function api(name: string, { fields, errors = ["not_found"] }: Answer) {
  const answer = (properties: object) => ({
    description: "An answer",
    content: {
      "application/json": {
        schema: { type: "object", properties, required: Object.keys(properties) },
      },
    },
  });
  const file = join(folder, `${name}.json`);
  writeFileSync(
    file,
    JSON.stringify({
      openapi: "3.1.0",
      info: { title: "Sample", version: "1.0.0" },
      paths: {
        "/api/today": {
          get: {
            responses: {
              200: answer(fields),
              404: answer({ error: { type: "string", enum: errors } }),
            },
          },
        },
      },
    }),
  );
  return file;
}

const kind = (...kinds: string[]) => ({ type: "string", enum: kinds });

test("names what an old app would no longer understand", () => {
  const before = api("before", { fields: { date: { type: "string" }, kind: kind("once") } });
  const after = api("after", { fields: { kind: kind("once", "weekly") } });
  const changes = breakingChanges(before, after).join("\n");
  expect(changes).toContain("GET /api/today removed the required property `date`");
  expect(changes).toContain("added the new `weekly` enum value");
});

test("lets an answer grow, and an error code the app shows as the general error", () => {
  const before = api("small", { fields: { kind: kind("once") } });
  const after = api("grown", {
    fields: { kind: kind("once"), note: { type: "string" } },
    errors: ["not_found", "too_many"],
  });
  expect(breakingChanges(before, after)).toEqual([]);
});
