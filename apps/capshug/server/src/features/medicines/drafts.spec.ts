import { messageRead, read } from "@capshug/contracts/testing";
import { draftPhotoPrompt, medicineDraftsSchema, messageInstructions } from "@capshug/contracts";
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
  server.ai.answer(messageRead([read()]));
  expect(await errorOf(await draft(null, { text: sentence }))).toEqual({
    status: 401,
    error: "not_signed_in",
  });
  expect(server.ai.requests).toEqual([]);
});

test("drafts use the device country, with no fallback for Canada", async () => {
  const token = await signUp();
  server.catalog.add({
    name: "Tylenol (Oral Pill)",
    catalogCode: "rxterms:1187315",
    activeIngredient: "acetaminophen",
  });
  const medicine = { name: "Tylenol", strength: "500 mg" };
  server.ai.answer(messageRead([read(medicine)]), messageRead([read()]));
  expect(
    await draftsOf(await draft(token, { text: "Tylenol 500 mg", region: "US" })),
  ).toMatchObject([{ catalogCode: "rxterms:1187315", activeIngredient: "acetaminophen" }]);
  expect(await draftsOf(await draft(token, { text: sentence, region: "CA" }))).toMatchObject([
    { catalogCode: null, activeIngredient: null },
  ]);
});

test("ADD-2: a typed sentence answers the expected draft", async () => {
  const token = await signUp();
  server.ai.answer(messageRead([read({ times: ["20:00", "08:00"] })]));
  expect(await draftsOf(await draft(token, { text: ` ${sentence} ` }))).toEqual([
    {
      name: "Losartana",
      strength: "50 mg",
      form: "pill",
      unit: "count",
      amount: 1,
      times: ["08:00", "20:00"],
      asNeeded: false,
      repeats: null,
      everyHours: null,
      courseDays: null,
      boxSize: null,
      stock: null,
      notes: null,
      activeIngredient: losartanaInCatalog.activeIngredient,
      catalogCode: losartanaInCatalog.catalogCode,
      changes: null,
    },
  ]);
  expect(server.ai.requests).toMatchObject([
    { instructions: messageInstructions, prompt: sentence },
  ]);
  expect(server.ai.requests[0]?.images).toBeUndefined();
});

test("ADD-12: a draft for Losartana Potássica 50 mg comes back with its active ingredient and catalog code", async () => {
  const token = await signUp();
  server.ai.answer(
    messageRead([
      read({ name: "Losartana Potássica" }),
      read({ name: "Metformina", strength: "850 mg" }),
    ]),
  );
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
  server.ai.answer(messageRead([read({ name: "Losartana Potássica" })]));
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
  server.ai.answer(messageRead([read({ name: null })]));
  const [only] = await draftsOf(await draft(token, { text: sentence }));
  expect(only).toMatchObject({ name: null, activeIngredient: null, catalogCode: null });
  expect(server.catalog.searched).toEqual([]);
});

test("ADD-1: a photo of the box answers a draft that passes the contract", async () => {
  const token = await signUp();
  server.ai.answer(messageRead([read({ times: [] })]));
  const [only] = await draftsOf(await draft(token, { photo: boxPhoto }));
  expect(only).toMatchObject({ name: "Losartana", strength: "50 mg", form: "pill", times: [] });
  expect(server.ai.requests).toMatchObject([{ prompt: draftPhotoPrompt, images: [boxPhoto] }]);
});

test("ADD-1: a box that says 30 comprimidos answers a box of 30, and a box size that can't be right is left out", async () => {
  const token = await signUp();
  server.ai.answer(messageRead([read({ boxSize: 30 }), read({ boxSize: -2 })]));
  const drafts = await draftsOf(await draft(token, { photo: boxPhoto }));
  expect(drafts.map(({ boxSize }) => boxSize)).toEqual([30, null]);
});

test("ADD-4: a prescription that names three medicines answers three drafts", async () => {
  const token = await signUp();
  server.ai.answer(
    messageRead([
      read(),
      read({ name: "Metformina", strength: "850 mg", times: ["07:00", "19:00"] }),
      read({ name: "Sinvastatina", strength: "20 mg", times: ["22:00"] }),
    ]),
  );
  const drafts = await draftsOf(await draft(token, { photo: boxPhoto }));
  expect(drafts.map(({ name, times }) => ({ name, times }))).toEqual([
    { name: "Losartana", times: ["08:00", "20:00"] },
    { name: "Metformina", times: ["07:00", "19:00"] },
    { name: "Sinvastatina", times: ["22:00"] },
  ]);
});

test("ADD-5: fields the AI couldn't read come back empty, and nothing is saved", async () => {
  const token = await signUp();
  server.ai.answer(
    messageRead([
      read({ strength: null, amount: null, times: [] }),
      read({ name: null, form: null, unit: null, strength: null, amount: null, times: [] }),
    ]),
  );
  expect(await draftsOf(await draft(token, { text: "Losartana" }))).toEqual([
    {
      name: "Losartana",
      strength: null,
      form: "pill",
      unit: "count",
      amount: null,
      times: [],
      asNeeded: false,
      repeats: null,
      everyHours: null,
      courseDays: null,
      boxSize: null,
      stock: null,
      notes: null,
      activeIngredient: losartanaInCatalog.activeIngredient,
      catalogCode: losartanaInCatalog.catalogCode,
      changes: null,
    },
  ]);
  expect(await server.rowsIn("medicines")).toBe(0);
  expect(await server.rowsIn("people")).toBe(0);
});

test("ADD-8: a unit the form doesn't allow becomes the form's unit, and insulin keeps its units", async () => {
  const token = await signUp();
  server.ai.answer(
    messageRead([
      read({ name: "Ozempic", form: "injection", unit: "ml", amount: 1 }),
      read({ name: "Lantus", form: "Injection", unit: "IU", amount: 10, times: ["22:00"] }),
      read({
        name: "Novalgina",
        form: "tablet",
        unit: "ml",
        times: ["8h00", "08:00", "25:00", "noon"],
      }),
    ]),
  );
  const drafts = await draftsOf(await draft(token, { text: "Ozempic, Lantus e Novalgina" }));
  expect(drafts.map(({ form, unit, times }) => ({ form, unit, times }))).toEqual([
    { form: "injection", unit: "count", times: ["08:00", "20:00"] },
    { form: "injection", unit: "iu", times: ["22:00"] },
    { form: null, unit: "ml", times: ["08:00"] },
  ]);
});

test("a correction sends the medicines so far and what was asked, and answers only what changes", async () => {
  const token = await signUp();
  server.ai.answer(
    messageRead([{ ...read({ times: ["09:00"] }), changes: 1 }, read({ name: "Vitamina D" })], {
      removed: [2, 7],
    }),
  );
  const response = await draft(token, {
    text: "é às 9h, tira o segundo e põe vitamina D",
    soFar: [read(), read({ name: "Metformina" })],
    asked: { medicine: 1, about: "times" },
  });
  expect(medicineDraftsSchema.parse(await response.json())).toMatchObject({
    drafts: [
      { name: "Losartana", times: ["09:00"], changes: 1 },
      { name: "Vitamina D", changes: null },
    ],
    removed: [2],
    healthQuestion: false,
  });
  const prompt = server.ai.requests[0]?.prompt;
  expect(prompt).toContain('2. {"name":"Metformina"');
  expect(prompt).toContain("asked about medicine 1: what times it is taken at");
  expect(await server.rowsIn("medicines")).toBe(0);
});

test("a change to a medicine that isn't in the conversation is a new one", async () => {
  const token = await signUp();
  server.ai.answer(messageRead([{ ...read(), changes: 3 }]));
  expect(await draftsOf(await draft(token, { text: sentence }))).toMatchObject([{ changes: null }]);
});

test("a question about health comes back only as a question, with no words from the AI", async () => {
  const token = await signUp();
  server.ai.answer({
    ...messageRead([], { healthQuestion: true }),
    advice: "Pode tomar sim",
  });
  const response = await draft(token, { text: "Posso tomar ibuprofeno com losartana?" });
  expect(await response.json()).toEqual({ drafts: [], removed: [], healthQuestion: true });
});

test("how often it is taken comes back as days the schedule can follow", async () => {
  const token = await signUp();
  const often = { every: 1, unit: "week", weekdays: [], daysOn: null, daysOff: null };
  server.ai.answer(
    messageRead([
      read({ repeats: { ...often, weekdays: [4, 1, 1, 9] } }),
      read({ repeats: { ...often, unit: "day", every: 2, weekdays: [1] } }),
      read({ repeats: { ...often, unit: "day", daysOn: 21, daysOff: 7 } }),
      read({ repeats: { ...often, unit: "day" } }),
      read({ asNeeded: true, times: [], amount: null }),
    ]),
  );
  const drafts = await draftsOf(await draft(token, { text: "cinco remédios" }));
  expect(drafts.map(({ repeats, asNeeded }) => ({ repeats, asNeeded }))).toEqual([
    { repeats: { every: 1, unit: "week", weekdays: [1, 4], cycle: null }, asNeeded: false },
    { repeats: { every: 2, unit: "day", weekdays: [], cycle: null }, asNeeded: false },
    {
      repeats: { every: 1, unit: "day", weekdays: [], cycle: { onDays: 21, offDays: 7 } },
      asNeeded: false,
    },
    { repeats: null, asNeeded: false },
    { repeats: null, asNeeded: true },
  ]);
});

test("ADD-6: past the monthly limit the next draft answers 429 with the reset date", async () => {
  const token = await signUp();
  server.limitAiTo(2);
  server.ai.answer(messageRead([read()]), messageRead([read()]), messageRead([read()]));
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
  server.ai.answer(messageRead([read()]));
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
  server.ai.answer(messageRead([read()]));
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
  server.ai.answer(messageRead([read()]), messageRead([read()]));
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
