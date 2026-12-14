import type { ChapterFact, RhythmChapter } from "@capshug/contracts";
import { beforeEach, expect, test } from "vitest";
import { createLocalCapshugClient, type LocalCapshugClient } from "../medicines/adapters/local.ts";
import { saoPaulo, sequentialIds, type SuiteClock } from "../medicines/adapters/testing.ts";
import { fiftyTaken } from "./adapters/testing.ts";
import { writeChapterSentences } from "./chapters.ts";

const clock: SuiteClock = { now: "2026-11-30T10:00:00.000Z" };
let client: LocalCapshugClient;
let chapter: RhythmChapter;

beforeEach(async () => {
  client = createLocalCapshugClient({
    now: () => clock.now,
    newId: sequentialIds(),
    timeZone: () => saoPaulo,
  });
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

test("RHY-4: a chapter already written isn't written again", async () => {
  const written = { ...chapter, sentences: fitting(chapter.facts, "Kept:") };

  expect(await writeChapterSentences(client, written)).toBe(written);
});

test("RHY-4: when the model fails, the chapter stays unwritten and the facts are still there", async () => {
  client.chapterModel.breakDown(true);

  await expect(writeChapterSentences(client, chapter)).rejects.toMatchObject({
    status: 503,
    body: { error: "ai_failed" },
  });
  const [kept] = (await client.rhythmProfile()).chapters;
  expect(kept).toEqual({ ...chapter, sentences: null });
  expect(kept?.facts.length).toBeGreaterThanOrEqual(3);
});
