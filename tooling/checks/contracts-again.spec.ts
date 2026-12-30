import { expect, test } from "vitest";
import { contractsAgainProblems, messages } from "./contracts-again.ts";

const contract = "apps/capshug/contracts/src/medicines/values.pure.ts";
const server = "apps/capshug/server/src/features/medicines/medicine.pure.ts";
const phone = "apps/capshug/mobile/src/features/medicines/wording.ts";
const site = "apps/capshug/site/src/features/packs/pack.ts";

const manifests = {
  "apps/capshug/contracts/package.json": '{ "name": "@capshug/contracts" }',
  "apps/capshug/server/package.json":
    '{ "name": "@capshug/server", "dependencies": { "@capshug/contracts": "workspace:*" } }',
  "apps/capshug/mobile/package.json":
    '{ "name": "@capshug/mobile", "dependencies": { "@capshug/contracts": "workspace:*" } }',
  "apps/capshug/site/package.json": '{ "name": "@capshug/site" }',
};

const problems = (
  files: Record<string, string>,
  allowed: readonly { file: string; name: string }[] = [],
) => contractsAgainProblems(new Map(Object.entries({ ...manifests, ...files })), allowed);

const statuses = 'export const medicineStatuses = ["active", "paused", "archived"] as const;\n';

test("refuses a list the contracts export, typed again as a type or in another order", () => {
  const message = messages.list("medicineStatuses", contract);
  expect(
    problems({
      [contract]: statuses,
      [server]: 'const now = 1;\nexport type Status = "active" | "paused" | "archived";\n',
      [phone]: 'const shown = ["archived", "active", "paused"];\n',
    }),
  ).toEqual([`${server}:2: ${message}`, `${phone}:1: ${message}`]);
});

test("accepts part of a list, a private list, and a part that can't import the contracts", () => {
  expect(
    problems({
      [contract]: `${statuses}const settled = ["taken", "skipped"] as const;\n`,
      [server]: 'const kept = ["active", "paused"];\nconst done = ["taken", "skipped"];\n',
      [site]: 'const shown = ["active", "paused", "archived"];\n',
    }),
  ).toEqual([]);
});

test("refuses a server type with a contract type's name, but not one with its own name", () => {
  expect(
    problems({
      [contract]: "export interface Person {\n  id: string;\n}\n",
      [server]:
        'import type { Person } from "@capshug/contracts";\ninterface OwnedPerson extends Person {\n  accountId: string;\n}\n',
      "apps/capshug/server/src/features/medicines/people/domain.ts":
        "export interface Person {\n  id: string;\n}\n",
      [phone]: "interface Person {\n  shown: boolean;\n}\n",
    }),
  ).toEqual([
    `apps/capshug/server/src/features/medicines/people/domain.ts:1: ${messages.type("Person", contract)}`,
  ]);
});

test("refuses a long pattern written twice in one product, but not a short one or another product's", () => {
  const wallClock = "const wallClock = /^\\d{4}-\\d{2}-\\d{2}T\\d{2}$/;\n";
  expect(
    problems({
      [phone]: wallClock,
      [contract]: `${wallClock}const digits = /^\\d+$/;\n`,
      [server]: "const digits = /^\\d+$/;\n",
      "apps/tastik/mobile/src/features/list/date.ts": wallClock,
    }),
  ).toEqual([`${phone}:1: ${messages.pattern(`${contract}:1`)}`]);
});

test("an entry allows one place, and asks for its removal once that place is gone", () => {
  const allowed = [{ file: server, name: "medicineStatuses" }];
  const copy = 'const all = ["active", "paused", "archived"];\n';
  expect(problems({ [contract]: statuses, [server]: copy }, allowed)).toEqual([]);
  expect(
    problems({ [contract]: statuses, [server]: copy + copy.replace("all", "more") }, allowed),
  ).toHaveLength(1);
  expect(problems({ [contract]: statuses, [server]: "" }, allowed)).toEqual([
    expect.stringContaining("Remove its entry"),
  ]);
});
