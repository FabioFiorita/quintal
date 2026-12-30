import type { CreateMedicine, ScheduleInput } from "@capshug/contracts";
import type {} from "@quintal/api/sandbox/vitest";
import { inject, test } from "vitest";
import { openCapshugSandbox, type CapshugSandboxOptions } from "./sandbox.ts";

export const start = "2026-12-04T10:00:00.000Z";
export const saoPaulo = "America/Sao_Paulo";

export const testCapshug = (options: Partial<CapshugSandboxOptions> = {}) =>
  openCapshugSandbox({
    host: inject("sandboxes"),
    now: () => start,
    newId: () => crypto.randomUUID(),
    timeZone: () => saoPaulo,
    ...options,
  });

export function asNeeded(id: string): ScheduleInput {
  return { id, kind: "as_needed", startsOn: "2026-12-04" };
}

export function daily(id: string, times: string[], startsOn = "2026-12-04"): ScheduleInput {
  return {
    id,
    kind: "times",
    startsOn,
    times: times.map((time) => ({ time, amount: 1 })),
    every: 1,
    unit: "day",
  };
}

export const capshugTest = test
  .extend("clock", () => ({ now: start }))
  .extend("client", ({ clock }) => testCapshug({ now: () => clock.now }))
  .extend(
    "medicine",
    ({ client }) =>
      (overrides: Partial<CreateMedicine> = {}): CreateMedicine => ({
        id: client.newId(),
        name: "Losartana",
        form: "pill",
        schedules: [daily(client.newId(), ["08:00"])],
        ...overrides,
      }),
  );
