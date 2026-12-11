import { chapterInstructions, type ChapterFact, type RhythmChapter } from "@capshug/contracts";
import { createLocalAppleModel } from "@quintal/ai/apple/local";
import { beforeEach, expect, test } from "vitest";
import { createLocalCapshugClient, type LocalCapshugClient } from "../medicines/adapters/local.ts";
import { saoPaulo, sequentialIds, type SuiteClock } from "../medicines/adapters/testing.ts";
import { fiftyTaken } from "./adapters/testing.ts";
import { writeChapterSentences } from "./chapters.ts";

const clock: SuiteClock = { now: "2026-11-30T10:00:00.000Z" };
let client: LocalCapshugClient;
let apple: ReturnType<typeof createLocalAppleModel>;
let chapter: RhythmChapter;

beforeEach(async () => {
  client = createLocalCapshugClient({
    now: () => clock.now,
    newId: sequentialIds(),
    timeZone: () => saoPaulo,
  });
  apple = createLocalAppleModel();
  await fiftyTaken(client, clock);
  const [opened] = (await client.rhythmProfile()).chapters;
  chapter = opened!;
});

function fitting(facts: readonly ChapterFact[], from: string) {
  return facts.map((fact) =>
    fact.kind === "longestStreak"
      ? `${from} ${fact.streakDays} days in a row.`
      : "onTimePercent" in fact
        ? `${from} ${fact.onTimePercent}% on time.`
        : `${from} a good start.`,
  );
}

test("RHY-4: Apple's model writes the chapter in the phone's language, and the server keeps it without its own model", async () => {
  const sentences = fitting(chapter.facts, "Apple:");
  apple.answer({ sentences });
  client.chapterModel.breakDown(true);

  const written = await writeChapterSentences(client, apple.model, chapter, "pt-BR");

  expect(written.sentences).toEqual(sentences);
  expect(apple.requests).toMatchObject([{ instructions: chapterInstructions }]);
  expect(apple.requests[0]?.prompt).toContain("Write in Brazilian Portuguese.");
});

test("RHY-4: without Apple's model, or when it fails or invents a number, the server writes the chapter", async () => {
  const fromServer = fitting(chapter.facts, "Server:");
  const invented = fitting(chapter.facts, "Apple:");
  invented[0] = "Apple: 12 days in a row.";
  const cases: [string, () => void][] = [
    ["unavailable", () => apple.setAvailable(false)],
    ["fails", () => apple.breakDown()],
    ["invents a number", () => apple.answer({ sentences: invented })],
  ];

  for (const [name, setUp] of cases) {
    client = createLocalCapshugClient({
      now: () => clock.now,
      newId: sequentialIds(),
      timeZone: () => saoPaulo,
    });
    apple = createLocalAppleModel();
    await fiftyTaken(client, clock);
    const [opened] = (await client.rhythmProfile()).chapters;
    setUp();
    client.chapterModel.answer({ sentences: fromServer });

    const written = await writeChapterSentences(client, apple.model, opened!, "en");

    expect([name, written.sentences]).toEqual([name, fromServer]);
  }
});

test("RHY-4: a chapter already written isn't written again", async () => {
  const written = { ...chapter, sentences: fitting(chapter.facts, "Kept:") };

  expect(await writeChapterSentences(client, apple.model, written, "en")).toBe(written);
  expect(apple.requests).toEqual([]);
});

test("RHY-4: when both models fail, the chapter stays unwritten and the facts are still there", async () => {
  apple.breakDown();
  client.chapterModel.breakDown(true);

  await expect(writeChapterSentences(client, apple.model, chapter, "en")).rejects.toMatchObject({
    status: 503,
    body: { error: "ai_failed" },
  });
  const [kept] = (await client.rhythmProfile()).chapters;
  expect(kept).toEqual({ ...chapter, sentences: null });
  expect(kept?.facts.length).toBeGreaterThanOrEqual(3);
});
