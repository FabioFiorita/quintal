import type { MedicineReading } from "@capshug/contracts";
import { createLocalAppleModel } from "@quintal/ai/apple/local";
import { beforeEach, expect, test } from "vitest";
import { createLocalCapshugClient, type LocalCapshugClient } from "../medicines/adapters/local.ts";
import { rejectsWith, saoPaulo, sequentialIds, start } from "../medicines/adapters/testing.ts";
import { readMedicines } from "./read-medicines.ts";

type Read = MedicineReading["medicines"][number];

const sentence = "Losartana 50 mg, 1 comprimido às 8h e às 20h";
const boxPhoto = { mimeType: "image/jpeg", data: "/9j/4AAQSkZJRg==" } as const;

function read(overrides: Partial<Read> = {}): Read {
  return {
    name: "Losartana Potássica",
    strength: "50 mg",
    form: "pill",
    unit: "count",
    amount: 1,
    times: ["08:00", "20:00"],
    everyHours: null,
    courseDays: null,
    boxSize: null,
    notes: null,
    ...overrides,
  };
}

const fromServer = { medicines: [read({ name: "Lida pelo servidor" })] };

let client: LocalCapshugClient;
let apple: ReturnType<typeof createLocalAppleModel>;

beforeEach(async () => {
  client = createLocalCapshugClient({
    now: () => start,
    newId: sequentialIds(),
    timeZone: () => saoPaulo,
  });
  apple = createLocalAppleModel();
});

const names = async (source: Parameters<typeof readMedicines>[2]) =>
  (await readMedicines(client, apple.model, source)).drafts.map(({ name }) => name);

test("Apple and server readings use the same US catalog", async () => {
  const reading = { medicines: [read({ name: "Tylenol", strength: "500 mg" })] };
  apple.answer(reading);
  client.ai.answer(reading);
  for (const model of [apple.model, undefined]) {
    expect(
      (await readMedicines(client, model, { text: "Tylenol 500 mg" }, "US")).drafts,
    ).toMatchObject([{ catalogCode: "rxterms:1187315", activeIngredient: "acetaminophen" }]);
  }
});

test("PLT-15: Apple's model reads a sentence, and the server only matches it in the catalog without using the allowance", async () => {
  client.ai.limitTo(0);
  apple.answer({ medicines: [read()] });
  const { drafts } = await readMedicines(client, apple.model, { text: sentence });
  expect(drafts).toMatchObject([
    {
      name: "Losartana Potássica",
      times: ["08:00", "20:00"],
      activeIngredient: "losartana",
      catalogCode: expect.stringMatching(/^\d{9}$/),
    },
  ]);
  expect(apple.requests).toMatchObject([{ prompt: sentence }]);
});

test("PLT-15: Apple's model reads a photo of the box as an image", async () => {
  client.ai.limitTo(0);
  apple.answer({ medicines: [read({ everyHours: 8, times: [] })] });
  expect(await names({ photo: boxPhoto })).toEqual(["Losartana Potássica"]);
  expect(apple.requests[0]?.images).toEqual([boxPhoto]);
});

test("PLT-15: when Apple's model is unavailable, the server's model reads it and it counts", async () => {
  apple.setAvailable(false);
  apple.answer({ medicines: [read()] });
  client.ai.answer(fromServer);
  expect(await names({ text: sentence })).toEqual(["Lida pelo servidor"]);
  expect(apple.requests).toEqual([]);
  client.ai.limitTo(1);
  await rejectsWith(
    readMedicines(client, apple.model, { text: sentence }),
    429,
    "ai_limit_reached",
  );
});

test("PLT-15: on a phone without Apple's model, the server's model reads it", async () => {
  client.ai.answer(fromServer);
  expect((await readMedicines(client, undefined, { text: sentence })).drafts).toMatchObject([
    { name: "Lida pelo servidor" },
  ]);
});

test("PLT-15: when Apple's model fails, the server's model reads it", async () => {
  apple.breakDown();
  client.ai.answer(fromServer);
  expect(await names({ text: sentence })).toEqual(["Lida pelo servidor"]);
});

test("PLT-15: when Apple's model leaves the times or the name empty, or finds nothing, the server's model reads it", async () => {
  for (const reading of [
    { medicines: [read({ times: [] })] },
    { medicines: [read(), read({ name: null })] },
    { medicines: [] },
  ]) {
    apple.answer(reading);
    client.ai.answer(fromServer);
    expect(await names({ text: sentence })).toEqual(["Lida pelo servidor"]);
  }
});

test("PLT-15: when the server's model then fails too, the add fails as it always did", async () => {
  apple.setAvailable(false);
  client.ai.breakDown(true);
  await rejectsWith(readMedicines(client, apple.model, { text: sentence }), 503, "ai_failed");
});
