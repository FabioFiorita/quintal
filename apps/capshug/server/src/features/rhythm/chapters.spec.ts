import {
  chapterInstructions,
  chapterWritingRequest,
  timeZoneHeader,
  type ChapterFact,
  type CreateMedicine,
  type Dose,
  type DoseChanges,
  type History,
  type Medicine,
  type RegisterDevice,
  type RhythmChapter,
  type RhythmProfile,
} from "@capshug/contracts";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { afterAll, beforeEach, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";

const days = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"];
const today = "2026-12-04";
const evening = "2026-12-04T22:00:00.000Z";
const clock = { now: evening };
const server = await createTestApp({ now: () => clock.now });
afterAll(() => server.dispose());
beforeEach(async () => {
  clock.now = evening;
  await server.reset();
});

async function createAccount(email = "ana@example.com") {
  const response = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
    body: JSON.stringify({ email, password: "correct horse battery", name: "" }),
  });
  expect(response.status).toBe(200);
  return response;
}

async function signUp(email?: string) {
  const response = await createAccount(email);
  return response.headers.get("set-auth-token") ?? "";
}

async function signIn(email = "ana@example.com") {
  const response = await server.fetch(`${testOrigin}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
    body: JSON.stringify({ email, password: "correct horse battery" }),
  });
  expect(response.status).toBe(200);
  return response.headers.get("set-auth-token") ?? "";
}

function call(
  token: string,
  method: string,
  path: string,
  body?: unknown,
  language: RegisterDevice["language"] = "en",
) {
  return server.fetch(`${testOrigin}/api${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      "accept-language": language,
      [timeZoneHeader]: "America/Sao_Paulo",
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function json<T>(response: Response, status = 200) {
  expect(response.status).toBe(status);
  return (await response.json()) as T;
}

const dosesPerDay = 10;

function fiveMinutesApart(count: number) {
  return Array.from({ length: count }, (_, index) => {
    const minutes = 8 * 60 + index * 5;
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  });
}

async function losartana(token: string) {
  clock.now = `${days[0]}T10:00:00.000Z`;
  const made = await json<Medicine>(
    await call(token, "POST", "/medicines", {
      id: crypto.randomUUID(),
      name: "Losartana",
      form: "pill",
      schedules: [
        {
          id: crypto.randomUUID(),
          kind: "times",
          startsOn: days[0]!,
          times: fiveMinutesApart(dosesPerDay).map((time) => ({ time, amount: 1 })),
          every: 1,
          unit: "day",
        },
      ],
    } satisfies CreateMedicine),
    201,
  );
  clock.now = evening;
  return made;
}

async function dosesOn(token: string, medicineId: string, date: string) {
  const day = await json<History>(await call(token, "GET", `/history?date=${date}`));
  return day.doses.filter((found) => found.medicineId === medicineId);
}

function takeRaw(token: string, date: string, doses: Dose[]) {
  return call(token, "POST", "/doses/take", {
    doses: doses.map(({ id, version }) => ({ id, version })),
    takenAt: `${date}T08:05:00-03:00`,
  });
}

async function take(token: string, date: string, doses: Dose[]) {
  return json<DoseChanges>(await takeRaw(token, date, doses));
}

async function register(token: string, language: RegisterDevice["language"], pushToken: string) {
  await json(
    await call(token, "POST", "/devices", {
      id: crypto.randomUUID(),
      pushToken,
      platform: "ios",
      language,
      criticalAlertsEnabled: false,
    } satisfies RegisterDevice),
  );
}

function profile(token: string, language: RegisterDevice["language"] = "en") {
  return call(token, "GET", "/rhythm/profile", undefined, language).then((response) =>
    json<RhythmProfile>(response),
  );
}

function chapterPushes() {
  return server.push.sent.filter(({ data }) => data.kind === "rhythm_chapter");
}

async function upToFortyNine(token: string) {
  const medicine = await losartana(token);
  for (const date of days.slice(0, -1)) {
    clock.now = `${date}T13:00:00.000Z`;
    await json(await call(token, "GET", `/today?date=${date}`));
    await take(token, date, await dosesOn(token, medicine.id, date));
  }
  clock.now = evening;
  const doses = await dosesOn(token, medicine.id, today);
  await take(token, today, doses.slice(0, dosesPerDay - 1));
  return { medicine, fiftieth: doses.slice(dosesPerDay - 1) };
}

test("RHY-3: the 50th dose taken from two sessions at once opens one chapter and sends one push to each device", async () => {
  const ana = await signUp();
  const tablet = await signIn();
  await register(ana, "en", "ExponentPushToken[phone]");
  await register(tablet, "pt-BR", "ExponentPushToken[tablet]");
  const { fiftieth } = await upToFortyNine(ana);

  const statuses = await Promise.all(
    [ana, tablet].map(async (token) => (await takeRaw(token, today, fiftieth)).status),
  );

  expect(statuses).toContain(200);
  expect(await server.rowsIn("rhythm_chapters")).toBe(1);
  const read = await profile(ana);
  expect(read).toMatchObject({ takenTotal: 50, next: { milestone: 200, remaining: 150 } });
  expect(read.chapters.map(({ milestone, unlockedAt }) => [milestone, unlockedAt])).toEqual([
    [50, evening],
  ]);
  expect(read.chapters[0]?.facts.map(({ kind }) => kind)).toEqual([
    "longestStreak",
    "bestTimeOfDay",
    "onTimeShare",
  ]);
  expect(read.chapters[0]?.facts[0]).toEqual({
    kind: "longestStreak",
    streakDays: 5,
    days,
  });
  expect(
    chapterPushes().map((message) =>
      message.kind === "alert" ? [message.token, message.title, message.level, message.data] : [],
    ),
  ).toEqual([
    [
      "ExponentPushToken[phone]",
      "50 doses logged. Your rhythm is ready.",
      "active",
      { kind: "rhythm_chapter", milestone: 50 },
    ],
    [
      "ExponentPushToken[tablet]",
      "50 doses registradas. Seu ritmo está pronto.",
      "active",
      { kind: "rhythm_chapter", milestone: 50 },
    ],
  ]);
});

test("RHY-3: the 50th dose opens its chapter when it is corrected to taken", async () => {
  const ana = await signUp();
  const { fiftieth } = await upToFortyNine(ana);

  await json(
    await call(ana, "PATCH", `/doses/${fiftieth[0]?.id}`, {
      version: fiftieth[0]?.version,
      status: "taken",
      takenAt: `${today}T08:05:00-03:00`,
    }),
  );

  expect((await profile(ana)).chapters.map(({ milestone }) => milestone)).toEqual([50]);
});

test("RHY-3: the 50th dose opens its chapter when it is an as-needed one", async () => {
  const ana = await signUp();
  await upToFortyNine(ana);
  const asNeeded = await json<Medicine>(
    await call(ana, "POST", "/medicines", {
      id: crypto.randomUUID(),
      name: "Dipirona",
      form: "pill",
      schedules: [{ id: crypto.randomUUID(), kind: "as_needed", startsOn: today }],
    } satisfies CreateMedicine),
    201,
  );

  await json(
    await call(ana, "POST", `/medicines/${asNeeded.id}/doses`, {
      id: crypto.randomUUID(),
      amount: 1,
    }),
    201,
  );

  expect((await profile(ana)).chapters.map(({ milestone }) => milestone)).toEqual([50]);
});

test("RHY-5: with Progress notifications off, the 50th dose opens the chapter without a push", async () => {
  const ana = await signUp();
  await register(ana, "en", "ExponentPushToken[phone]");
  const { fiftieth } = await upToFortyNine(ana);
  await json(await call(ana, "PATCH", "/reminders/preferences", { progressNotifications: false }));

  await take(ana, today, fiftieth);

  expect((await profile(ana)).chapters.map(({ milestone }) => milestone)).toEqual([50]);
  expect(chapterPushes()).toEqual([]);
});

test("RHY-3: doses after the milestone keep the chapter as it was and send nothing more", async () => {
  const ana = await signUp();
  await register(ana, "en", "ExponentPushToken[phone]");
  const { medicine, fiftieth } = await upToFortyNine(ana);
  await take(ana, today, fiftieth);
  const opened = await profile(ana);

  clock.now = "2026-12-05T22:00:00.000Z";
  await take(ana, "2026-12-05", (await dosesOn(ana, medicine.id, "2026-12-05")).slice(0, 3));

  const later = await profile(ana);
  expect(later.takenTotal).toBe(53);
  expect(later.chapters).toEqual(opened.chapters);
  expect(chapterPushes()).toHaveLength(1);
});

async function fiftyTaken(token: string) {
  const { fiftieth } = await upToFortyNine(token);
  await take(token, today, fiftieth);
  const [chapter] = (await profile(token)).chapters;
  if (chapter === undefined) throw new Error("The 50th dose opened no chapter");
  return chapter;
}

function writeRaw(token: string, language: RegisterDevice["language"] = "en", milestone = 50) {
  return call(token, "POST", `/rhythm/chapters/${milestone}/sentences`, undefined, language);
}

function fitting(facts: readonly ChapterFact[], from = "") {
  return facts.map((fact, index) => {
    switch (fact.kind) {
      case "longestStreak":
        return `${from}Your best run was ${fact.streakDays} days in a row.`;
      case "onTimeShare":
        return `${from}${fact.onTimePercent}% of ${fact.doses} doses were on time.`;
      case "mostMissed":
        return `${from}${fact.name} was missed ${fact.missed} times.`;
      default:
        return `${from}Fact ${index === 0 ? "one" : "two"}: ${fact.onTimePercent}% on time.`;
    }
  });
}

test("RHY-4: the server writes once in the asked language, outside the monthly AI limit", async () => {
  const ana = await signUp();
  const chapter = await fiftyTaken(ana);
  server.limitAiTo(0);
  const sentences = fitting(chapter.facts, "Em português: ");
  server.ai.answer({ sentences });

  const written = await json<RhythmChapter>(await writeRaw(ana, "pt-BR"));
  const again = await json<RhythmChapter>(await writeRaw(ana, "pt-BR"));

  expect(written.sentences).toEqual(sentences);
  expect(again.sentences).toEqual(sentences);
  expect(server.ai.requests).toHaveLength(1);
  expect(server.ai.requests[0]).toMatchObject({ instructions: chapterInstructions });
  expect(server.ai.requests[0]?.prompt).toContain("Write in Brazilian Portuguese.");
  expect(server.ai.requests[0]?.prompt).toContain("5 days");
  expect((await profile(ana, "pt-BR")).chapters[0]?.sentences).toEqual(sentences);
  expect((await profile(ana)).chapters[0]?.sentences).toBeNull();
});

test("RHY-4: every number the request hands the model may be written back", async () => {
  const ana = await signUp();
  const chapter = await fiftyTaken(ana);
  const echoed = chapterWritingRequest(chapter.facts, "en")
    .prompt.split("\n")
    .filter((line) => /^\d+\. /.test(line))
    .map((line) => line.replace(/^\d+\. /, ""));

  server.ai.answer({ sentences: echoed });
  const written = await json<RhythmChapter>(await writeRaw(ana));

  expect(chapter.facts.map((fact) => fact.kind)).toContain("bestTimeOfDay");
  expect(written.sentences).toEqual(echoed);
});

test("RHY-4: a number that isn't in the facts is refused, nothing is kept, and the next open writes again", async () => {
  const ana = await signUp();
  const chapter = await fiftyTaken(ana);
  const invented = fitting(chapter.facts);
  invented[0] = "Your best run was 12 days in a row.";
  server.ai.answer({ sentences: invented });

  const refused = await writeRaw(ana);

  expect(refused.status).toBe(503);
  expect(await refused.json()).toEqual({ error: "ai_failed" });
  expect(await server.rowsIn("rhythm_chapter_sentences")).toBe(0);
  expect((await profile(ana)).chapters[0]?.sentences).toBeNull();

  const sentences = fitting(chapter.facts);
  server.ai.answer({ sentences });
  expect((await json<RhythmChapter>(await writeRaw(ana))).sentences).toEqual(sentences);
});
