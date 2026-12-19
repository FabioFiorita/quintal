import type { LocalCapshugClient } from "@capshug/client/local";
import type { ChapterFact, PushData } from "@capshug/contracts";
import {
  forgetRouterNavigations,
  routerNavigations,
  setRouterHistory,
} from "@quintal/mobile-testing/expo-router";
import { Linking } from "react-native";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { redirectSystemPath } from "../../app/+native-intent.ts";
import RhythmChapterRoute from "../../app/(tabs)/(reports)/rhythm/[milestone].tsx";
import ReportsRoute from "../../app/(tabs)/(reports)/reports.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { useOpenPushes } from "../reminders/open-pushes.ts";

const days = [30, 1, 2, 3, 4] as const;
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const deviceClock = { timeZone: () => timeZone };

function on(day: (typeof days)[number], hours: number, minutes = 0) {
  return new Date(2026, day === 30 ? 10 : 11, day, hours, minutes);
}

function localDay(instant: Date) {
  const pad = (number: number) => String(number).padStart(2, "0");
  return `${instant.getFullYear()}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())}`;
}

async function takeDoses(client: LocalCapshugClient, count: number) {
  vi.setSystemTime(on(30, 7));
  const times = Array.from({ length: 10 }, (_, index) => ({
    time: `08:${String(index * 5).padStart(2, "0")}`,
    amount: 1,
  }));
  const losartana = await client.createMedicine({
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    stock: 90,
    schedules: [
      {
        id: client.newId(),
        kind: "times",
        startsOn: "2026-11-30",
        times,
        every: 1,
        unit: "day",
      },
    ],
  });
  let left = count;
  for (const day of days) {
    vi.setSystemTime(on(day, 9));
    await client.day(localDay(on(day, 9)));
    const { doses } = await client.history(localDay(on(day, 9)));
    const due = doses.filter(({ medicineId }) => medicineId === losartana.id).slice(0, left);
    left -= due.length;
    if (due.length > 0) {
      await client.takeDoses({
        doses: due.map(({ id, version }) => ({ id, version })),
        takenAt: on(day, 8, 5).toISOString(),
      });
    }
  }
  vi.setSystemTime(on(4, 20));
}

function written(facts: readonly ChapterFact[]) {
  return facts.map((fact) =>
    fact.kind === "longestStreak"
      ? `You kept every dose on time ${fact.streakDays} days in a row.`
      : "onTimePercent" in fact
        ? `${fact.onTimePercent}% of these were right on time.`
        : "A steady start.",
  );
}

function Opener() {
  useOpenPushes();
  return null;
}

describe("Your rhythm chapters", () => {
  const { show } = useTestScreen();

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    forgetRouterNavigations();
    setRouterHistory({ params: { milestone: "50" } });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test("RHY-3: before 50 doses, Your habits shows how many are left to the first chapter", async () => {
    await show(<ReportsRoute />, { ...deviceClock, before: (client) => takeDoses(client, 32) });
    await expect.element(page.getByRole("heading", { name: "Your habits" })).toBeVisible();
    await expect
      .element(page.getByRole("progressbar", { name: "32 of 50 doses to your first chapter" }))
      .toBeVisible();
  });

  test("RHY-3: the 50th dose opens a chapter in Reports, and tapping it opens the chapter", async () => {
    await show(<ReportsRoute />, { ...deviceClock, before: (client) => takeDoses(client, 50) });
    await expect
      .element(page.getByRole("progressbar", { name: "50 of 200 doses to the next chapter" }))
      .toBeVisible();
    await page.getByRole("link", { name: "50 doses, Dec 4" }).click();
    expect(routerNavigations()).toEqual(["/rhythm/50"]);
  });

  test("RHY-4: without consent the chapter shows local facts without sending them for writing", async () => {
    let writeChapter;
    await show(<RhythmChapterRoute />, {
      ...deviceClock,
      aiChoice: { enabled: true, consented: false },
      before: async (client) => {
        await takeDoses(client, 50);
        writeChapter = vi.spyOn(client, "writeChapter");
      },
    });
    await expect
      .element(page.getByRole("button", { name: "Longest run on time: 5 days" }))
      .toBeVisible();
    expect(writeChapter).not.toHaveBeenCalled();
  });

  test("RHY-4: the server writes the chapter, and a sentence opens the days behind it", async () => {
    let facts: ChapterFact[] = [];
    const harness = await show(<RhythmChapterRoute />, {
      ...deviceClock,
      before: async (client) => {
        await takeDoses(client, 50);
        facts = (await client.rhythmProfile()).chapters[0]!.facts;
        client.chapterModel.answer({ sentences: written(facts) });
      },
    });
    await expect.element(page.getByRole("heading", { name: "50 doses" })).toBeVisible();
    const streak = page.getByRole("button", {
      name: "You kept every dose on time 5 days in a row.",
    });
    await expect.element(streak).toBeVisible();
    await expect.element(page.getByText("Dec 2", { exact: true })).not.toBeInTheDocument();
    await streak.click();
    for (const day of ["Nov 30", "Dec 1", "Dec 2", "Dec 3", "Dec 4"]) {
      await expect.element(page.getByText(day, { exact: true })).toBeVisible();
    }
    expect((await harness.client.rhythmProfile()).chapters[0]?.sentences).toEqual(written(facts));
  });

  test("RHY-4: when the model fails, the chapter shows its facts as plain lines after one request", async () => {
    let writeChapter;
    await show(<RhythmChapterRoute />, {
      ...deviceClock,
      before: async (client) => {
        await takeDoses(client, 50);
        client.chapterModel.breakDown(true);
        writeChapter = vi.spyOn(client, "writeChapter");
      },
    });
    await expect
      .element(page.getByRole("button", { name: "Longest run on time: 5 days" }))
      .toBeVisible();
    await expect
      .element(page.getByRole("button", { name: /^On time: \d+% of 50 doses$/ }))
      .toBeVisible();
    expect(writeChapter).toHaveBeenCalledOnce();
  });

  test("RHY-4 in Portuguese: the plain lines read in Portuguese", async () => {
    await show(<RhythmChapterRoute />, {
      ...deviceClock,
      locale: "pt-BR",
      before: async (client) => {
        await takeDoses(client, 50);
        client.chapterModel.breakDown(true);
      },
    });
    await expect.element(page.getByRole("heading", { name: "50 doses" })).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Maior sequência no horário: 5 dias" }))
      .toBeVisible();
    await expect
      .element(page.getByRole("button", { name: /^No horário: \d+% de 50 doses$/ }))
      .toBeVisible();
  });

  test("RHY-3 and RHY-5: tapping a rhythm push opens its page as Capshug's own link, through +native-intent", async () => {
    const opened = vi.spyOn(Linking, "openURL");
    const harness = await show(<Opener />);
    const pushes: [PushData, string | null][] = [
      [{ kind: "rhythm_chapter", milestone: 50 }, "capshug://rhythm/50"],
      [{ kind: "rhythm_month", month: "2026-11" }, "capshug://rhythm/months/2026-11"],
      [{ kind: "low_stock", medicineIds: [] }, null],
    ];
    const links: string[] = [];
    for (const [push, link] of pushes) {
      await harness.notifications.respond("expo.modules.notifications.actions.DEFAULT", push);
      if (link !== null) links.push(link);
      await vi.waitFor(() => expect(opened.mock.calls.map(([called]) => called)).toEqual(links));
    }
    for (const [link] of opened.mock.calls) {
      expect(redirectSystemPath({ path: link, initial: false })).toBe(link);
      expect(redirectSystemPath({ path: link, initial: true })).toBe(link);
    }
    expect(routerNavigations()).toEqual([]);
  });
});
