import type { CreateMedicine, ScheduleInput } from "@capshug/contracts";
import { test } from "vitest";
import type { CapshugClient } from "../../../client.ts";
import type { CapshugClientSources } from "./local.ts";

export const start = "2026-12-04T10:00:00.000Z";
export const saoPaulo = "America/Sao_Paulo";

export function sequentialIds() {
  let sequence = 0;
  return () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`;
}

export interface SuiteClock {
  now: string;
}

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

export type FreshClient = (sources: CapshugClientSources) => CapshugClient | Promise<CapshugClient>;

export function clientTest(freshClient: FreshClient) {
  return test
    .extend("clock", (): SuiteClock => ({ now: start }))
    .extend("client", ({ clock }) =>
      freshClient({ now: () => clock.now, newId: sequentialIds(), timeZone: () => saoPaulo }),
    )
    .extend(
      "medicine",
      ({ client }) =>
        (overrides: Partial<CreateMedicine> = {}): CreateMedicine => ({
          id: client.newId(),
          name: "Dipirona",
          form: "pill",
          schedules: [asNeeded(client.newId())],
          ...overrides,
        }),
    );
}

export type ClientTest = ReturnType<typeof clientTest>;
