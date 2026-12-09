import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, vi } from "vitest";

const slot = vi.hoisted(() => ({ operations: [] as string[], needs: [] as unknown[] }));

vi.mock("../verify/machine.ts", () => ({
  heavyStep: async (operation: string, need: unknown, work: () => Promise<number>) => {
    slot.needs.push(need);
    slot.operations.push(`${operation} takes the slot`);
    const status = await work();
    slot.operations.push(`${operation} frees the slot`);
    return status;
  },
}));

const { pushChecks, runPushChecks } = await import("./push-checks.ts");

test("the pre-push hook runs the push checks, so pushes wait for the machine's build slot", () => {
  const hooks = readFileSync(join(import.meta.dirname, "../../lefthook.yml"), "utf8");
  const prePush = hooks.slice(hooks.indexOf("pre-push:"));
  expect(prePush).toMatch(/^\s+- run: node tooling\/checks\/push-checks\.ts\s*$/m);
  expect(prePush).not.toMatch(/pnpm (lint|typecheck)/);
  expect(prePush).toMatch(/^\s+follow: true\s*$/m);
});

test("the checks run inside the build slot, lint first and the type check last", async () => {
  slot.operations.length = 0;
  const ran: string[] = [];
  const status = await runPushChecks((command) => {
    ran.push(command.join(" "));
    slot.operations.push(command.join(" "));
    return 0;
  });
  expect(status).toBe(0);
  expect(ran).toEqual(pushChecks.map((command) => command.join(" ")));
  expect(slot.operations[0]).toBe("the pre-push checks takes the slot");
  expect(slot.operations.at(-1)).toBe("the pre-push checks frees the slot");
  expect(slot.needs.at(-1)).toEqual({ memoryMiB: 6144 });
});

test("a failing check stops the push with its status and skips the heavier checks after it", async () => {
  const ran: string[] = [];
  const status = await runPushChecks((command) => {
    ran.push(command.join(" "));
    return command.includes("format:check") ? 2 : 0;
  });
  expect(status).toBe(2);
  expect(ran).toEqual(["pnpm lint", "pnpm format:check"]);
});
