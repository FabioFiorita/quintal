import { memorySessionStore } from "@quintal/auth/client";
import { createTestApp } from "@capshug/server/testing";
import { afterAll, beforeAll, expect, test } from "vitest";
import { CapshugApiError } from "../../../errors.ts";
import { testCapshugAchievements } from "../../achievements/adapters/testing.ts";
import { testCapshugDoses } from "../../doses/adapters/testing.ts";
import { testCapshugDrafts } from "../../drafts/adapters/testing.ts";
import { testCapshugHistory } from "../../history/adapters/testing.ts";
import { testCapshugReminders } from "../../reminders/adapters/testing.ts";
import { novemberSummaryAt, testCapshugReports } from "../../reports/adapters/testing.ts";
import { testCapshugTimeZone } from "../../time-zone/adapters/testing.ts";
import { createCapshugClient } from "./http.ts";
import type { CapshugClientSources } from "./local.ts";
import { asNeeded, rejectsWith, testCapshugCatalog, testCapshugMedicines } from "./testing.ts";

const url = "http://capshug.test";
let server: Awaited<ReturnType<typeof createTestApp>>;
let sources: CapshugClientSources;

beforeAll(async () => {
  server = await createTestApp({ now: () => sources.now() });
});

afterAll(async () => server?.dispose());

async function signedIn(email: string) {
  const client = createCapshugClient(url, {
    fetch: server.fetch,
    session: memorySessionStore(),
    language: "en",
    newId: () => sources.newId(),
    timeZone: () => sources.timeZone(),
  });
  await client.signUp({ email, password: "correct horse battery" });
  return client;
}

async function fresh(next: CapshugClientSources) {
  sources = next;
  await server.reset();
  return signedIn("owner@example.com");
}

testCapshugMedicines("HTTP client with local D1", fresh);
testCapshugDoses("HTTP client with local D1", fresh);
testCapshugHistory("HTTP client with local D1", fresh);
testCapshugDrafts("HTTP client with local D1", async (next) => ({
  client: await fresh(next),
  ai: {
    answer: (...readings) => server.ai.answer(...readings),
    limitTo: (monthlyLimit) => server.limitAiTo(monthlyLimit),
    breakDown: (broken) => {
      server.ai.unreachable = broken;
    },
  },
}));
testCapshugReports(
  "HTTP client with local D1",
  fresh,
  (_client, sentences) => server.ai.answer({ sentences }),
  async (client) => {
    await client.registerDevice({
      id: crypto.randomUUID(),
      pushToken: "ExponentPushToken[phone]",
      platform: "ios",
      language: "en",
      criticalAlertsEnabled: false,
    });
    await server.runJob(novemberSummaryAt);
  },
);
testCapshugAchievements("HTTP client with local D1", fresh);
testCapshugReminders("HTTP client with local D1", fresh);
testCapshugTimeZone("HTTP client with local D1", fresh);
testCapshugCatalog("HTTP client with local D1", async (entries) => {
  const client = await fresh(realSources());
  server.catalog.entries = [...entries];
  return client;
});

function realSources(): CapshugClientSources {
  return {
    now: () => "2026-12-04T10:00:00.000Z",
    newId: () => crypto.randomUUID(),
    timeZone: () => "America/Sao_Paulo",
  };
}

test("each account sees only its own medicines", async () => {
  sources = realSources();
  await server.reset();
  const ana = await signedIn("ana@example.com");
  const bia = await signedIn("bia@example.com");
  const input = {
    id: ana.newId(),
    name: "Dipirona",
    form: "pill" as const,
    schedules: [asNeeded(ana.newId())],
  };
  const made = await ana.createMedicine(input);
  expect(await bia.listMedicines()).toEqual([]);
  await rejectsWith(bia.archiveMedicine(made.id), 404, "medicine_not_found");
  await rejectsWith(bia.medicineInfo(made.id), 404, "medicine_not_found");
  await rejectsWith(bia.medicineActivity(made.id), 404, "medicine_not_found");
  await rejectsWith(bia.createMedicine(input), 409, "id_taken");
  expect(await ana.listMedicines()).toEqual([made]);
});

test("refuses medicines and doses without an account", async () => {
  sources = realSources();
  const signedOut = createCapshugClient(url, {
    fetch: server.fetch,
    language: "en",
    newId: () => crypto.randomUUID(),
    timeZone: () => "UTC",
  });
  const result = signedOut.listMedicines();
  await expect(result).rejects.toBeInstanceOf(CapshugApiError);
  await rejectsWith(result, 401, "not_signed_in");
  await rejectsWith(signedOut.day("2026-12-04"), 401, "not_signed_in");
});

test("refuses changes past the per-minute limit but still reads", async () => {
  sources = realSources();
  await server.reset();
  const client = await signedIn("busy@example.com");
  server.blocked.changes = true;
  await rejectsWith(
    client.createMedicine({
      id: client.newId(),
      name: "Dipirona",
      form: "pill",
      schedules: [asNeeded(client.newId())],
    }),
    429,
    "too_many_changes",
  );
  expect(await client.listMedicines()).toEqual([]);
  server.blocked.changes = false;
});
