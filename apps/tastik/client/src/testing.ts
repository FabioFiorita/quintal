import type {} from "@quintal/api/sandbox/vitest";
import { inject } from "vitest";
import { openTastikSandbox, type TastikPerson } from "./sandbox.ts";

export const testTastik = (person: TastikPerson = {}) =>
  openTastikSandbox({
    host: inject("sandboxes"),
    newId: () => crypto.randomUUID(),
    ...person,
  });
