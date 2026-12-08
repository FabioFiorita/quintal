import {
  catalogMedicinesSchema,
  limits,
  medicineInfoSchema,
  timeZoneHeader,
  type CreateMedicine,
  type Medicine,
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

const leafletUrl = `https://consultas.anvisa.gov.br/#/bulario/q/?numeroRegistro=${losartanaInCatalog.catalogCode}`;

async function signUp(email = "ana@example.com") {
  const response = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
    body: JSON.stringify({ email, password: "correct horse battery", name: "" }),
  });
  expect(response.status).toBe(200);
  const { user } = (await response.json()) as { user: { id: string } };
  return { token: response.headers.get("set-auth-token") ?? "", accountId: user.id };
}

function call(token: string, method: string, path: string, body?: unknown) {
  return server.fetch(`${testOrigin}/api${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      [timeZoneHeader]: "America/Sao_Paulo",
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function losartana(overrides: Partial<CreateMedicine> = {}): CreateMedicine {
  return {
    id: crypto.randomUUID(),
    name: "Losartana Potássica",
    strength: "50 mg",
    activeIngredient: losartanaInCatalog.activeIngredient,
    catalogCode: losartanaInCatalog.catalogCode,
    form: "pill",
    schedules: [{ id: crypto.randomUUID(), kind: "as_needed", startsOn: "2026-12-04" }],
    ...overrides,
  };
}

async function create(token: string, input: CreateMedicine) {
  const response = await call(token, "POST", "/medicines", input);
  expect(response.status).toBe(201);
  return (await response.json()) as Medicine;
}

async function info(token: string, medicineId: string) {
  const response = await call(token, "GET", `/medicines/${medicineId}/info`);
  expect(response.status).toBe(200);
  return medicineInfoSchema.parse(await response.json());
}

async function errorOf(response: Response) {
  return { status: response.status, ...((await response.json()) as object) };
}

test("MPG-2: a medicine linked to the fixture catalog code links to its leaflet in Anvisa's public search", async () => {
  const { token } = await signUp();
  const made = await create(token, losartana());
  expect(await info(token, made.id)).toEqual({
    activeIngredient: "losartana",
    catalogCode: losartanaInCatalog.catalogCode,
    leafletUrl,
  });
});

test("ADD-12: creating and editing a medicine keeps its active ingredient and catalog code", async () => {
  const { token } = await signUp();
  const made = await create(token, losartana());
  expect(made).toMatchObject({
    activeIngredient: "losartana",
    catalogCode: losartanaInCatalog.catalogCode,
  });
  const [listed] = (await (await call(token, "GET", "/medicines")).json()) as Medicine[];
  expect(listed).toMatchObject({
    activeIngredient: "losartana",
    catalogCode: losartanaInCatalog.catalogCode,
  });

  const edited = await call(token, "PATCH", `/medicines/${made.id}`, {
    version: made.version,
    activeIngredient: "losartana potássica",
    catalogCode: null,
  });
  expect(edited.status).toBe(200);
  expect(await edited.json()).toMatchObject({
    activeIngredient: "losartana potássica",
    catalogCode: null,
  });
  expect(await info(token, made.id)).toEqual({
    activeIngredient: "losartana potássica",
    catalogCode: null,
    leafletUrl: null,
  });
});

test("MPG-2: no leaflet link for a medicine the catalog doesn't know, or while the catalog is unreachable", async () => {
  const { token } = await signUp();
  const unlinked = await create(
    token,
    losartana({ name: "Chá de camomila", activeIngredient: null, catalogCode: null }),
  );
  expect(await info(token, unlinked.id)).toEqual({
    activeIngredient: null,
    catalogCode: null,
    leafletUrl: null,
  });

  const unknown = await create(token, losartana({ catalogCode: "999999999" }));
  expect(await info(token, unknown.id)).toEqual({
    activeIngredient: "losartana",
    catalogCode: "999999999",
    leafletUrl: null,
  });

  const linked = await create(token, losartana());
  server.catalog.unreachable = true;
  expect(await info(token, linked.id)).toEqual({
    activeIngredient: "losartana",
    catalogCode: losartanaInCatalog.catalogCode,
    leafletUrl: null,
  });
});

test("MPG-2: the leaflet link still opens after the subscription lapses", async () => {
  server.store.subscribeEveryone = false;
  const ana = await signUp();
  server.store.subscribe(ana.accountId, "2026-12-04T10:05:00.000Z");
  const made = await create(ana.token, losartana());
  server.store.subscribers.delete(ana.accountId);
  clock.now = "2026-12-04T10:10:00.000Z";

  expect((await info(ana.token, made.id)).leafletUrl).toBe(leafletUrl);
  expect(await errorOf(await call(ana.token, "POST", `/medicines/${made.id}/archive`))).toEqual({
    status: 402,
    error: "subscription_required",
  });
});

test("MPG-2: another account's medicine answers 404, and signed out answers 401", async () => {
  const ana = await signUp();
  const bia = await signUp("bia@example.com");
  const made = await create(ana.token, losartana());
  expect(await errorOf(await call(bia.token, "GET", `/medicines/${made.id}/info`))).toEqual({
    status: 404,
    error: "medicine_not_found",
  });
  expect(await errorOf(await server.fetch(`${testOrigin}/api/medicines/${made.id}/info`))).toEqual({
    status: 401,
    error: "not_signed_in",
  });
});

async function suggestions(token: string, typed: string) {
  const response = await call(token, "GET", `/catalog/medicines?name=${encodeURIComponent(typed)}`);
  expect(response.status).toBe(200);
  return catalogMedicinesSchema.parse(await response.json()).medicines;
}

test("ADD-12: names from the catalog are suggested while typing, and one letter suggests nothing", async () => {
  const { token } = await signUp();
  server.catalog.add({
    name: "DIPIRONA SÓDICA",
    activeIngredient: "dipirona monoidratada",
    catalogCode: "100000001",
  });
  server.catalog.add({
    name: "DIPIRONA SÓDICA",
    activeIngredient: "dipirona monoidratada",
    catalogCode: "100000002",
  });
  expect(await suggestions(token, "dipi")).toEqual([
    {
      name: "Dipirona Sódica",
      activeIngredient: "dipirona monoidratada",
      catalogCode: "100000001",
    },
  ]);
  expect(await suggestions(token, "LOSÁ")).toEqual([
    {
      name: "Losartana Potássica",
      activeIngredient: "losartana",
      catalogCode: losartanaInCatalog.catalogCode,
    },
  ]);
  expect(await suggestions(token, "d")).toEqual([]);
  expect(await suggestions(token, "Chá de camomila")).toEqual([]);
  server.catalog.unreachable = true;
  expect(await suggestions(token, "dipi")).toEqual([]);
});

test("ADD-12: a suggestion leaves out an ingredient too long to save with the medicine", async () => {
  const { token } = await signUp();
  const ingredients = Array.from({ length: 12 }, (_, index) => `vitamina ${index + 1}`).join(", ");
  expect(ingredients.length).toBeGreaterThan(limits.ingredientLength);
  server.catalog.add({
    name: "POLIVITAMÍNICO",
    activeIngredient: ingredients,
    catalogCode: "100000003",
  });
  const [suggested] = await suggestions(token, "poli");
  expect(suggested).toEqual({
    name: "Polivitamínico",
    activeIngredient: null,
    catalogCode: "100000003",
  });
  const made = await create(token, losartana(suggested!));
  expect(made).toMatchObject({ name: "Polivitamínico", catalogCode: "100000003" });
});

test("ADD-12: suggestions work without a subscription and before signing in, and a connection that searches too often gets too_many_searches", async () => {
  server.store.subscribeEveryone = false;
  const ana = await signUp();
  expect(await suggestions(ana.token, "losartana")).toHaveLength(1);
  const signedOut = await server.fetch(`${testOrigin}/api/catalog/medicines?name=losartana`);
  expect(signedOut.status).toBe(200);
  expect(catalogMedicinesSchema.parse(await signedOut.json()).medicines).toEqual([
    {
      name: losartanaInCatalog.name,
      activeIngredient: losartanaInCatalog.activeIngredient,
      catalogCode: losartanaInCatalog.catalogCode,
    },
  ]);
  server.blocked.searches = true;
  expect(await errorOf(await server.fetch(`${testOrigin}/api/catalog/medicines?name=lo`))).toEqual({
    status: 429,
    error: "too_many_searches",
  });
  expect(await errorOf(await call(ana.token, "GET", "/catalog/medicines?name=lo"))).toEqual({
    status: 429,
    error: "too_many_searches",
  });
  server.blocked.searches = false;
  const tooLong = "a".repeat(limits.nameLength + 1);
  expect(await errorOf(await call(ana.token, "GET", `/catalog/medicines?name=${tooLong}`))).toEqual(
    { status: 400, error: "invalid_input" },
  );
});
