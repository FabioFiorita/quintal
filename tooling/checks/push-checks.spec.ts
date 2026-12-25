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

const { runPushChecks } = await import("./push-checks.ts");

test("a failing check stops the push with its status and skips later checks", async () => {
  const ran: string[] = [];
  const status = await runPushChecks((command) => {
    ran.push(command.join(" "));
    return command.includes("lint") ? 2 : 0;
  });
  expect(status).toBe(2);
  expect(ran).toEqual(["pnpm lint"]);
});
