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

async function newAccount(email?: string) {
  const response = await createAccount(email);
  const { user } = (await response.json()) as { user: { id: string } };
  return user.id;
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

test("RHY-3: 49 doses taken show the progress and open no chapter", async () => {
  const ana = await signUp();
  await upToFortyNine(ana);

  expect(await profile(ana)).toEqual({
    takenTotal: 49,
    next: { milestone: 50, remaining: 1 },
    chapters: [],
  });
  expect(chapterPushes()).toEqual([]);
});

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

test("RHY-5: with Progress notifications off, the 50th dose opens the chapter without a push", async () => {
  const ana = await signUp();
  await register(ana, "en", "ExponentPushToken[phone]");
  const { fiftieth } = await upToFortyNine(ana);
  await json(await call(ana, "PATCH", "/reminders/preferences", { progressNotifications: false }));

  await take(ana, today, fiftieth);

  expect((await profile(ana)).chapters.map(({ milestone }) => milestone)).toEqual([50]);
  expect(chapterPushes()).toEqual([]);
});

test("RHY-3: opening the same chapter twice at once keeps one, and only one opening announces it", async () => {
  const accountId = await newAccount();
  const chapter = { milestone: 50 as const, unlockedAt: evening, facts: [] };

  const opened = await Promise.all([
    server.rhythm.unlock(accountId, chapter),
    server.rhythm.unlock(accountId, chapter),
  ]);
  const again = await server.rhythm.unlock(accountId, {
    ...chapter,
    unlockedAt: "2026-12-05T10:00:00.000Z",
  });

  expect(opened.filter(Boolean)).toHaveLength(1);
  expect(again).toBe(false);
  expect(await server.rhythm.chapters(accountId)).toEqual([chapter]);
  expect(await server.rowsIn("rhythm_chapters")).toBe(1);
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

test("RHY-3: the profile needs an account", async () => {
  expect((await call("", "GET", "/rhythm/profile")).status).toBe(401);
});

async function fiftyTaken(token: string) {
  const { fiftieth } = await upToFortyNine(token);
  await take(token, today, fiftieth);
  const [chapter] = (await profile(token)).chapters;
  if (chapter === undefined) throw new Error("The 50th dose opened no chapter");
  return chapter;
}

function writeRaw(
  token: string,
  sentences: string[] | null,
  language: RegisterDevice["language"] = "en",
  milestone = 50,
) {
  return call(token, "POST", `/rhythm/chapters/${milestone}/sentences`, { sentences }, language);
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

test("RHY-4: sentences from Apple's model that fit the facts are kept as the phone wrote them", async () => {
  const ana = await signUp();
  const chapter = await fiftyTaken(ana);
  const sentences = fitting(chapter.facts);

  const written = await json<RhythmChapter>(await writeRaw(ana, sentences));

  expect(written).toEqual({ ...chapter, sentences });
  expect(server.ai.requests).toEqual([]);
  expect((await profile(ana)).chapters[0]?.sentences).toEqual(sentences);
  expect((await profile(ana, "pt-BR")).chapters[0]?.sentences).toBeNull();
});

test("RHY-4: with nothing from the phone, the server writes once in the asked language, outside the monthly AI limit", async () => {
  const ana = await signUp();
  const chapter = await fiftyTaken(ana);
  server.limitAiTo(0);
  const sentences = fitting(chapter.facts, "Em português: ");
  server.ai.answer({ sentences });

  const written = await json<RhythmChapter>(await writeRaw(ana, null, "pt-BR"));
  const again = await json<RhythmChapter>(await writeRaw(ana, null, "pt-BR"));

  expect(written.sentences).toEqual(sentences);
  expect(again.sentences).toEqual(sentences);
  expect(server.ai.requests).toHaveLength(1);
  expect(server.ai.requests[0]).toMatchObject({ instructions: chapterInstructions });
  expect(server.ai.requests[0]?.prompt).toContain("Write in Brazilian Portuguese.");
  expect(server.ai.requests[0]?.prompt).toContain("5 days");
  expect((await profile(ana, "pt-BR")).chapters[0]?.sentences).toEqual(sentences);
});

test("RHY-4: every number the request hands the model may be written back", async () => {
  const ana = await signUp();
  const chapter = await fiftyTaken(ana);
  const echoed = chapterWritingRequest(chapter.facts, "en")
    .prompt.split("\n")
    .filter((line) => /^\d+\. /.test(line))
    .map((line) => line.replace(/^\d+\. /, ""));

  const written = await json<RhythmChapter>(await writeRaw(ana, echoed));

  expect(chapter.facts.map((fact) => fact.kind)).toContain("bestTimeOfDay");
  expect(written.sentences).toEqual(echoed);
  expect(server.ai.requests).toEqual([]);
});

test("RHY-4: a number that isn't in the facts is refused, nothing is kept, and the next open writes again", async () => {
  const ana = await signUp();
  const chapter = await fiftyTaken(ana);
  const invented = fitting(chapter.facts);
  invented[0] = "Your best run was 12 days in a row.";
  server.ai.answer({ sentences: invented });

  const refused = await writeRaw(ana, null);

  expect(refused.status).toBe(503);
  expect(await refused.json()).toEqual({ error: "ai_failed" });
  expect(await server.rowsIn("rhythm_chapter_sentences")).toBe(0);
  expect((await profile(ana)).chapters[0]?.sentences).toBeNull();

  const sentences = fitting(chapter.facts);
  server.ai.answer({ sentences });
  expect((await json<RhythmChapter>(await writeRaw(ana, null))).sentences).toEqual(sentences);
});

test("RHY-4: the phone's sentences with an invented number or a missing fact are set aside for the server's", async () => {
  const ana = await signUp();
  const chapter = await fiftyTaken(ana);
  const sentences = fitting(chapter.facts, "Server: ");
  server.ai.answer({ sentences }, { sentences });

  const invented = fitting(chapter.facts);
  invented[1] = "You took 99% on time.";
  const fromInvented = await json<RhythmChapter>(await writeRaw(ana, invented));
  const fromShort = await json<RhythmChapter>(
    await writeRaw(ana, fitting(chapter.facts).slice(1), "pt-BR"),
  );

  expect(fromInvented.sentences).toEqual(sentences);
  expect(fromShort.sentences).toEqual(sentences);
  expect(server.ai.requests).toHaveLength(2);
});

test("RHY-4: two devices writing at once keep the first sentences, and both get them", async () => {
  const ana = await signUp();
  const tablet = await signIn();
  const chapter = await fiftyTaken(ana);

  const [first, second] = await Promise.all([
    writeRaw(ana, fitting(chapter.facts, "Phone: ")).then((response) =>
      json<RhythmChapter>(response),
    ),
    writeRaw(tablet, fitting(chapter.facts, "Tablet: ")).then((response) =>
      json<RhythmChapter>(response),
    ),
  ]);

  expect(first.sentences).toEqual(second.sentences);
  expect(await server.rowsIn("rhythm_chapter_sentences")).toBe(1);
  expect((await profile(ana)).chapters[0]?.sentences).toEqual(first.sentences);
});

test("RHY-4: a chapter not opened yet can't be written", async () => {
  const ana = await signUp();
  await fiftyTaken(ana);

  const response = await writeRaw(ana, null, "en", 200);

  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({ error: "chapter_not_found" });
  expect((await writeRaw(ana, null, "en", 7)).status).toBe(400);
  expect(server.ai.requests).toEqual([]);
});
