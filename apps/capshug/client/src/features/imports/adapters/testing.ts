import type { LegacyImportPayload } from "@capshug/contracts";
import { saoPaulo } from "../../../testing.ts";

const losartanaSchedule = "20000000-0000-4000-8000-000000000001";
const dipironaSchedule = "20000000-0000-4000-8000-000000000002";

export const legacySeed = {
  sourceVersion: "5.x",
  timeZone: saoPaulo,
  medicines: [
    {
      name: "Losartana",
      strength: "50 mg",
      form: "pill",
      status: "active",
      stock: 40,
      schedules: [
        {
          id: losartanaSchedule,
          kind: "times",
          startsOn: "2026-11-01",
          times: [
            { time: "08:00", amount: 1 },
            { time: "20:00", amount: 1 },
          ],
          every: 1,
          unit: "day",
        },
      ],
      doses: [
        {
          scheduleId: losartanaSchedule,
          dueAt: "2026-12-03T11:00:00.000Z",
          amount: 1,
          status: "taken",
          takenAt: "2026-12-03T11:10:00.000Z",
        },
        {
          scheduleId: losartanaSchedule,
          dueAt: "2026-12-03T23:00:00.000Z",
          amount: 1,
          status: "taken",
          takenAt: "2026-12-04T01:00:00.000Z",
        },
        {
          scheduleId: losartanaSchedule,
          dueAt: "2026-12-04T11:00:00.000Z",
          amount: 1,
          status: "skipped",
        },
      ],
      refills: [
        {
          quantity: 30,
          priceCents: 2590,
          currency: "BRL",
          occurredAt: "2026-12-01T15:00:00.000Z",
        },
      ],
      createdAt: "2026-11-01T12:00:00.000Z",
    },
    {
      name: "Dipirona",
      form: "pill",
      status: "paused",
      pausedUntil: null,
      schedules: [{ id: dipironaSchedule, kind: "as_needed", startsOn: "2026-11-01" }],
      doses: [
        {
          scheduleId: null,
          dueAt: "2026-12-02T18:00:00.000Z",
          amount: 2,
          status: "taken",
        },
      ],
      refills: [],
      createdAt: "2026-11-01T12:00:00.000Z",
    },
  ],
  badges: [{ badge: "takenTotal10", earnedAt: "2026-11-20T12:00:00.000Z" }],
} satisfies LegacyImportPayload;
