import type { PushData } from "@porcelain/contracts";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { testPeople, type Call } from "../testing-people.ts";
import { testReviews } from "../testing-reviews.ts";
import { pretendCloudflare, testApp } from "../testing.ts";

const origin = "https://porcelain.test";
let server: Awaited<ReturnType<typeof testApp>>;
beforeAll(async () => {
  server = await testApp(origin, pretendCloudflare().hosting);
});
afterAll(() => server.dispose());
beforeEach(() => server.reset());

const { signUp, signIn, link } = testPeople(
  origin,
  (...asked) => server.fetch(...asked),
  (email) => server.confirmEmail(email),
);
const linkWithReview = testReviews(link);

const tokenOf = (phone: string) => `ExponentPushToken[${phone}]`;
const register = async (person: Call, phone: string, language: "en" | "pt-BR" = "en") =>
  (await person("PUT", "/notifications/phone", { pushToken: tokenOf(phone), language })).status;

const title = "Heat the oven sooner";

async function anaReviews() {
  const ana = await signUp("ana@example.com");
  const { topicId, tell } = await linkWithReview(ana);
  return {
    ana,
    topicId,
    save: async (...kinds: PushData["kind"][]) => {
      server.pushes.sent.length = 0;
      await tell(kinds.map((kind) => ({ kind, topicId, title })));
      await server.flushBackground();
      return server.pushes.sent;
    },
  };
}

test("each phone hears in its own language which review is ready, was answered or asks", async () => {
  const { ana, topicId, save } = await anaReviews();
  expect(await register(ana, "ana")).toBe(204);
  expect(await register(await signIn("ana@example.com"), "tablet", "pt-BR")).toBe(204);
  expect(await register(await signUp("bia@example.com"), "bia")).toBe(204);

  expect(await save()).toEqual([]);
  expect(await save("ready")).toMatchObject([
    {
      token: tokenOf("ana"),
      title: "A review is ready for you",
      body: title,
      data: { kind: "ready", topicId },
    },
    { token: tokenOf("tablet"), title: "Uma revisão está pronta para você", body: title },
  ]);
  expect(await save("asked")).toMatchObject([
    { title: "The agent asked you a question", body: title, data: { kind: "asked", topicId } },
    { title: "O agente fez uma pergunta para você" },
  ]);
  expect(await save("answered")).toMatchObject([
    { title: "The agent answered you", data: { kind: "answered", topicId } },
    { title: "O agente respondeu você" },
  ]);
});

test("a phone that signed out, or went to someone else, hears nothing more", async () => {
  const { ana, save } = await anaReviews();
  const tablet = await signIn("ana@example.com");
  await register(ana, "ana");
  await register(tablet, "tablet");
  expect((await tablet("POST", "/auth/sign-out", {})).status).toBe(200);
  expect(await save("ready")).toMatchObject([{ token: tokenOf("ana") }]);

  await register(await signUp("bia@example.com"), "ana");
  expect(await save("asked")).toEqual([]);
});

test("a phone that uninstalled the app is forgotten, and another failure is reported", async () => {
  const { ana, save } = await anaReviews();
  await register(ana, "ana");
  await register(await signIn("ana@example.com"), "gone");
  server.pushes.reject(tokenOf("gone"));
  server.pushes.refuse(tokenOf("ana"), "InvalidCredentials", "BadDeviceToken");
  expect(await save("ready")).toEqual([]);
  expect(await server.rowsIn("phones")).toBe(1);
  expect(server.errorReports()).toHaveLength(1);
});
