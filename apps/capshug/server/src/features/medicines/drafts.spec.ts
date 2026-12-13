import {
  draftInstructions,
  draftPhotoPrompt,
  medicineDraftsSchema,
  type MedicineReading,
} from "@capshug/contracts";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { afterAll, beforeEach, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";
import { losartanaInCatalog } from "../../integrations/catalog/local.pure.ts";

const clock = { now: "2026-12-04T10:00:00.000Z" };
const server = await createTestApp({ now: () => clock.now });
afterAll(() => server.dispose());
beforeEach(async () => {
  clock.now = "2026-12-04T10:00:00.000Z";
  await server.reset();
});

const sentence = "Losartana 50 mg, 1 comprimido às 8h e às 20h";
const boxPhoto = { mimeType: "image/jpeg", data: "/9j/4AAQSkZJRg==" } as const;

type Read = MedicineReading["medicines"][number];

function read(overrides: Partial<Read> = {}): Read {
  return {
    name: "Losartana",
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

const phoneDraft = {
  name: "Losartana",
  strength: "50 mg",
  form: "pill",
  unit: "count",
  amount: 1,
  times: ["08:00", "20:00"],
  everyHours: null,
  courseDays: null,
  boxSize: null,
  notes: null,
};

async function signUp(email = "ana@example.com") {
  const response = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
    body: JSON.stringify({ email, password: "correct horse battery", name: "" }),
  });
  expect(response.status).toBe(200);
  return response.headers.get("set-auth-token") ?? "";
}

function draft(token: string | null, body: unknown) {
  return server.fetch(`${testOrigin}/api/medicines/drafts`, {
    method: "POST",
    headers: {
      ...(token === null ? {} : { authorization: `Bearer ${token}` }),
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

async function draftsOf(response: Response) {
  expect(response.status).toBe(200);
  return medicineDraftsSchema.parse(await response.json()).drafts;
}

async function errorOf(response: Response) {
  return { status: response.status, ...((await response.json()) as object) };
}

test("a signed-out request gets 401 and never reaches the model", async () => {
  server.ai.answer({ medicines: [read()] });
  expect(await errorOf(await draft(null, { text: sentence }))).toEqual({
    status: 401,
    error: "not_signed_in",
  });
  expect(server.ai.requests).toEqual([]);
});

test("server and phone drafts use the device country, with no fallback for Canada", async () => {
  const token = await signUp();
  server.catalog.add({
    name: "Tylenol (Oral Pill)",
    catalogCode: "rxterms:1187315",
    activeIngredient: "acetaminophen",
  });
  const medicine = { ...phoneDraft, name: "Tylenol", strength: "500 mg" };
  server.ai.answer({ medicines: [read(medicine)] });
  for (const source of [{ text: "Tylenol 500 mg" }, { drafts: [medicine] }]) {
    expect(await draftsOf(await draft(token, { ...source, region: "US" }))).toMatchObject([
      { catalogCode: "rxterms:1187315", activeIngredient: "acetaminophen" },
    ]);
  }
  expect(await draftsOf(await draft(token, { drafts: [phoneDraft], region: "CA" }))).toMatchObject([
    { catalogCode: null, activeIngredient: null },
  ]);
});

test("ADD-2: a typed sentence answers the expected draft", async () => {
  const token = await signUp();
  server.ai.answer({ medicines: [read({ times: ["20:00", "08:00"] })] });
  expect(await draftsOf(await draft(token, { text: ` ${sentence} ` }))).toEqual([
    {
      name: "Losartana",
      strength: "50 mg",
      form: "pill",
      unit: "count",
      amount: 1,
      times: ["08:00", "20:00"],
      everyHours: null,
      courseDays: null,
      boxSize: null,
      notes: null,
      activeIngredient: losartanaInCatalog.activeIngredient,
      catalogCode: losartanaInCatalog.catalogCode,
    },
  ]);
  expect(server.ai.requests).toMatchObject([{ instructions: draftInstructions, prompt: sentence }]);
  expect(server.ai.requests[0]?.images).toBeUndefined();
});

test("ADD-12: a draft for Losartana Potássica 50 mg comes back with its active ingredient and catalog code", async () => {
  const token = await signUp();
  server.ai.answer({
    medicines: [
      read({ name: "Losartana Potássica" }),
      read({ name: "Metformina", strength: "850 mg" }),
    ],
  });
  const [losartana, metformina] = await draftsOf(
    await draft(token, { text: "Losartana Potássica 50 mg e Metformina 850 mg" }),
  );
  expect(losartana).toMatchObject({
    name: "Losartana Potássica",
    strength: "50 mg",
    activeIngredient: "losartana",
    catalogCode: losartanaInCatalog.catalogCode,
  });
  expect(metformina).toMatchObject({
    name: "Metformina",
    activeIngredient: null,
    catalogCode: null,
  });
  expect(server.catalog.searched).toEqual(["Losartana Potássica 50 mg", "Metformina 850 mg"]);
});

test("ADD-12: drafting still answers while the catalog is unreachable, without a match", async () => {
  const token = await signUp();
  server.catalog.unreachable = true;
  server.ai.answer({ medicines: [read({ name: "Losartana Potássica" })] });
  const [only] = await draftsOf(await draft(token, { text: "Losartana Potássica 50 mg" }));
  expect(only).toMatchObject({
    name: "Losartana Potássica",
    times: ["08:00", "20:00"],
    activeIngredient: null,
    catalogCode: null,
  });
});

test("ADD-12: a draft without a name isn't looked up in the catalog", async () => {
  const token = await signUp();
  server.ai.answer({ medicines: [read({ name: null })] });
  const [only] = await draftsOf(await draft(token, { text: sentence }));
  expect(only).toMatchObject({ name: null, activeIngredient: null, catalogCode: null });
  expect(server.catalog.searched).toEqual([]);
});

test("PLT-15: drafts Apple's model read on the phone are matched against the catalog without the server's model or the allowance", async () => {
  const token = await signUp();
  server.limitAiTo(0);
  const [losartana, metformina] = await draftsOf(
    await draft(token, {
      drafts: [
        { ...phoneDraft, name: "Losartana Potássica" },
        { ...phoneDraft, name: "Metformina", strength: "850 mg", catalogCode: "made-up" },
      ],
    }),
  );
  expect(losartana).toEqual({
    ...phoneDraft,
    name: "Losartana Potássica",
    activeIngredient: "losartana",
    catalogCode: losartanaInCatalog.catalogCode,
  });
  expect(metformina).toMatchObject({
    name: "Metformina",
    activeIngredient: null,
    catalogCode: null,
  });
  expect(server.ai.requests).toEqual([]);
  expect(await server.rowsIn("ai_usage")).toBe(0);
});

test("PLT-15: drafts from the phone must fit the draft contract", async () => {
  const token = await signUp();
  for (const drafts of [
    [],
    Array.from({ length: 11 }, () => phoneDraft),
    [{ ...phoneDraft, times: ["8h"] }],
    [{ ...phoneDraft, name: "L".repeat(1000) }],
  ]) {
    expect(await errorOf(await draft(token, { drafts }))).toEqual({
      status: 400,
      error: "invalid_input",
    });
  }
});

test("ADD-1: a photo of the box answers a draft that passes the contract", async () => {
  const token = await signUp();
  server.ai.answer({ medicines: [read({ times: [] })] });
  const [only] = await draftsOf(await draft(token, { photo: boxPhoto }));
  expect(only).toMatchObject({ name: "Losartana", strength: "50 mg", form: "pill", times: [] });
  expect(server.ai.requests).toMatchObject([{ prompt: draftPhotoPrompt, images: [boxPhoto] }]);
});

test("ADD-1: a box that says 30 comprimidos answers a box of 30, and a box size that can't be right is left out", async () => {
  const token = await signUp();
  server.ai.answer({ medicines: [read({ boxSize: 30 }), read({ boxSize: -2 })] });
  const drafts = await draftsOf(await draft(token, { photo: boxPhoto }));
  expect(drafts.map(({ boxSize }) => boxSize)).toEqual([30, null]);
});

test("ADD-4: a prescription that names three medicines answers three drafts", async () => {
  const token = await signUp();
  server.ai.answer({
    medicines: [
      read(),
      read({ name: "Metformina", strength: "850 mg", times: ["07:00", "19:00"] }),
      read({ name: "Sinvastatina", strength: "20 mg", times: ["22:00"] }),
    ],
  });
  const drafts = await draftsOf(await draft(token, { photo: boxPhoto }));
  expect(drafts.map(({ name, times }) => ({ name, times }))).toEqual([
    { name: "Losartana", times: ["08:00", "20:00"] },
    { name: "Metformina", times: ["07:00", "19:00"] },
    { name: "Sinvastatina", times: ["22:00"] },
  ]);
});

test("ADD-5: fields the AI couldn't read come back empty, and nothing is saved", async () => {
  const token = await signUp();
  server.ai.answer({
    medicines: [
      read({ strength: null, amount: null, times: [] }),
      read({ name: null, form: null, unit: null, strength: null, amount: null, times: [] }),
    ],
  });
  expect(await draftsOf(await draft(token, { text: "Losartana" }))).toEqual([
    {
      name: "Losartana",
      strength: null,
      form: "pill",
      unit: "count",
      amount: null,
      times: [],
      everyHours: null,
      courseDays: null,
      boxSize: null,
      notes: null,
      activeIngredient: losartanaInCatalog.activeIngredient,
      catalogCode: losartanaInCatalog.catalogCode,
    },
  ]);
  expect(await server.rowsIn("medicines")).toBe(0);
  expect(await server.rowsIn("people")).toBe(0);
});

test("ADD-8: a unit the form doesn't allow becomes the form's unit, and insulin keeps its units", async () => {
  const token = await signUp();
  server.ai.answer({
    medicines: [
      read({ name: "Ozempic", form: "injection", unit: "ml", amount: 1 }),
      read({ name: "Lantus", form: "Injection", unit: "IU", amount: 10, times: ["22:00"] }),
      read({
        name: "Novalgina",
        form: "tablet",
        unit: "ml",
        times: ["8h00", "08:00", "25:00", "noon"],
      }),
    ],
  });
  const drafts = await draftsOf(await draft(token, { text: "Ozempic, Lantus e Novalgina" }));
  expect(drafts.map(({ form, unit, times }) => ({ form, unit, times }))).toEqual([
    { form: "injection", unit: "count", times: ["08:00", "20:00"] },
    { form: "injection", unit: "iu", times: ["22:00"] },
    { form: null, unit: "ml", times: ["08:00"] },
  ]);
});

test("ADD-6: past the monthly limit the next draft answers 429 with the reset date", async () => {
  const token = await signUp();
  server.limitAiTo(2);
  server.ai.answer({ medicines: [read()] }, { medicines: [read()] }, { medicines: [read()] });
  expect((await draft(token, { text: sentence })).status).toBe(200);
  expect((await draft(token, { text: sentence })).status).toBe(200);
  expect(await errorOf(await draft(token, { text: sentence }))).toEqual({
    status: 429,
    error: "ai_limit_reached",
    resetsAt: "2027-01-01T00:00:00.000Z",
  });
  expect(server.ai.requests).toHaveLength(2);

  const other = await signUp("bia@example.com");
  expect((await draft(other, { text: sentence })).status).toBe(200);

  clock.now = "2027-01-01T00:00:00.000Z";
  server.ai.answer({ medicines: [read()] });
  expect((await draft(token, { text: sentence })).status).toBe(200);
});

test("a model failure answers 503 ai_failed and doesn't use up the allowance", async () => {
  const token = await signUp();
  server.limitAiTo(1);
  server.ai.unreachable = true;
  expect(await errorOf(await draft(token, { text: sentence }))).toEqual({
    status: 503,
    error: "ai_failed",
  });
  server.ai.unreachable = false;
  server.ai.answer({ medicines: [{ name: 1 }] });
  expect(await errorOf(await draft(token, { text: sentence }))).toEqual({
    status: 503,
    error: "ai_failed",
  });
  server.ai.answer({ medicines: [read()] });
  expect((await draft(token, { text: sentence })).status).toBe(200);
});

test("asks for a sentence or a photo, not both, and refuses an oversized photo", async () => {
  const token = await signUp();
  const tooBig = { mimeType: "image/jpeg", data: "A".repeat(6_666_672) };
  for (const body of [
    {},
    { text: "   " },
    { text: sentence, photo: boxPhoto },
    { photo: { mimeType: "image/gif", data: boxPhoto.data } },
    { photo: tooBig },
  ]) {
    expect(await errorOf(await draft(token, body))).toEqual({
      status: 400,
      error: "invalid_input",
    });
  }
  expect(server.ai.requests).toEqual([]);
  expect(await server.rowsIn("ai_usage")).toBe(0);
});

test("too many changes in a minute answer 429 too_many_changes before the model runs", async () => {
  const token = await signUp();
  server.blocked.changes = true;
  expect(await errorOf(await draft(token, { text: sentence }))).toEqual({
    status: 429,
    error: "too_many_changes",
  });
  server.blocked.changes = false;
  expect(server.ai.requests).toEqual([]);
});

test("ACC-6: deleting the account deletes its AI usage", async () => {
  const token = await signUp();
  const kept = await signUp("bia@example.com");
  server.ai.answer({ medicines: [read()] }, { medicines: [read()] });
  await draft(token, { text: sentence });
  await draft(kept, { text: sentence });
  expect(await server.rowsIn("ai_usage")).toBe(2);

  const deleted = await server.fetch(`${testOrigin}/api/auth/delete-user`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      origin: testOrigin,
    },
    body: "{}",
  });
  expect(deleted.status).toBe(200);
  expect(await server.rowsIn("ai_usage")).toBe(1);
});
