import type { KeepTopic } from "@porcelain/contracts";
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
const { linkMachine, keepReview } = testReviews(link);

const tokenOf = (phone: string) => `ExponentPushToken[${phone}]`;
const register = async (person: Call, phone: string, language: "en" | "pt-BR" = "en") =>
  (await person("PUT", "/notifications/phone", { pushToken: tokenOf(phone), language })).status;

async function anaReviews() {
  const ana = await signUp("ana@example.com");
  const linked = await linkMachine(ana);
  const { topic, review } = await keepReview(linked);
  const quiet = { answered: [], asked: [], failed: [] };
  const open = { ...review.listed, status: "open" as const };
  return {
    ana,
    topicId: topic.id,
    save: async (
      topicNow: Partial<KeepTopic["topic"]>,
      news: Partial<KeepTopic["listed"]["news"]> = {},
    ) => {
      server.pushes.sent.length = 0;
      const now = {
        ...review,
        topic: { ...topic, ...topicNow },
        listed: { ...open, news: { ...quiet, ...news } },
      };
      expect((await linked.computer("PUT", "/computer/topics", now)).status).toBe(204);
      await server.flushBackground();
      return server.pushes.sent;
    },
  };
}

test("each phone hears once which review is ready, was answered or has a question", async () => {
  const { ana, topicId, save } = await anaReviews();
  expect(await register(ana, "ana")).toBe(204);
  expect(await register(await signIn("ana@example.com"), "tablet", "pt-BR")).toBe(204);
  expect(await register(await signUp("bia@example.com"), "bia")).toBe(204);

  expect(await save({ draft: true })).toEqual([]);
  expect(await save({ draft: false })).toMatchObject([
    {
      token: tokenOf("ana"),
      title: "A review is ready for you",
      body: "Heat the oven sooner",
      data: { kind: "ready", topicId },
    },
    {
      token: tokenOf("tablet"),
      title: "Uma revisão está pronta para você",
      body: "Heat the oven sooner",
    },
  ]);
  expect(await save({ draft: false, version: 2 })).toEqual([]);

  expect(await save({}, { asked: ["oven"] })).toMatchObject([
    {
      title: "The agent asked you a question",
      body: "Heat the oven sooner",
      data: { kind: "asked", topicId },
    },
    { title: "O agente fez uma pergunta para você" },
  ]);
  expect(await save({}, { asked: ["oven", "salt"] })).toEqual([]);
  expect(await save({}, { asked: ["salt"], answered: ["yeast"] })).toMatchObject([
    { title: "The agent answered you", data: { kind: "answered", topicId } },
    { title: "O agente respondeu você" },
  ]);
  expect(await save({ archivedAt: "2026-12-31T12:00:00.000Z" }, {})).toEqual([]);
});

test("a phone that signed out, or went to someone else, hears nothing more", async () => {
  const { ana, save } = await anaReviews();
  const tablet = await signIn("ana@example.com");
  await register(ana, "ana");
  await register(tablet, "tablet");
  expect((await tablet("POST", "/auth/sign-out", {})).status).toBe(200);
  expect(await save({ draft: false })).toMatchObject([{ token: tokenOf("ana") }]);

  await register(await signUp("bia@example.com"), "ana");
  expect(await save({}, { asked: ["oven"] })).toEqual([]);
});

test("a phone that uninstalled the app is forgotten, and another failure is reported", async () => {
  const { ana, save } = await anaReviews();
  await register(ana, "ana");
  await register(await signIn("ana@example.com"), "gone");
  server.pushes.reject(tokenOf("gone"));
  server.pushes.refuse(tokenOf("ana"), "InvalidCredentials", "BadDeviceToken");
  expect(await save({ draft: false })).toEqual([]);
  expect(await server.rowsIn("phones")).toBe(1);
  expect(server.errorReports()).toHaveLength(1);
});
