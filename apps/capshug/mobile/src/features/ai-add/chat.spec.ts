import type { MedicineDraft, MedicineDrafts } from "@capshug/contracts";
import { read as losartana } from "@capshug/contracts/testing";
import { translator } from "@capshug/i18n";
import { expect, test } from "vitest";
import { createInput } from "../medicine-form/draft.ts";
import {
  applyReading,
  nextQuestion,
  onlyWhenNeeded,
  soFarOf,
  typedNumber,
  withAmount,
  withStock,
  withTimes,
  withWeekdays,
  type ChatMedicine,
} from "./chat.ts";
import { factsOf } from "./chat-wording.ts";

const today = "2026-12-04";

function reading() {
  let made = 0;
  return { newId: () => `id-${(made += 1)}`, today, locale: "pt-BR" };
}

function draft(overrides: Partial<MedicineDraft> = {}): MedicineDraft {
  return {
    ...losartana(),
    times: ["08:00", "20:00"],
    form: "pill",
    unit: "count",
    repeats: null,
    activeIngredient: null,
    catalogCode: null,
    changes: null,
    ...overrides,
  };
}

const answered = (drafts: MedicineDraft[], rest: Partial<MedicineDrafts> = {}): MedicineDrafts => ({
  drafts,
  removed: [],
  healthQuestion: false,
  ...rest,
});

function chatOf(...drafts: MedicineDraft[]) {
  return applyReading([], [], answered(drafts), "text", reading()).medicines;
}

function sentFor(medicines: readonly ChatMedicine[]) {
  return medicines.map(({ draft: unsaved }) => soFarOf(unsaved, today));
}

const change = (medicines: readonly ChatMedicine[], answer: MedicineDrafts) =>
  applyReading(medicines, sentFor(medicines), answer, "text", reading());

const about = (medicines: readonly ChatMedicine[]) => nextQuestion(medicines)?.about;

const schedulesOf = (medicine: ChatMedicine) => {
  const checked = createInput(medicine.draft, "medicine", today);
  return checked.ok ? checked.input.schedules : checked.problems;
};

test("it asks for what is missing in order, and only a lone medicine is asked how many are left", () => {
  const weekly: MedicineDraft["repeats"] = { every: 1, unit: "week", weekdays: [], cycle: null };
  const [start] = chatOf(draft({ name: null, repeats: weekly, times: [], amount: null }));
  let medicine = start!;
  const asked = [about([medicine])];
  medicine = { ...medicine, draft: { ...medicine.draft, name: "Alendronato" } };
  asked.push(about([medicine]));
  medicine = withWeekdays(medicine, [1]);
  asked.push(about([medicine]));
  medicine = withTimes(medicine, ["08:00"], () => "row");
  asked.push(about([medicine]));
  medicine = withAmount(medicine, 1, "pt-BR");
  asked.push(about([medicine]), about([medicine, medicine]));
  medicine = withStock(medicine, null, "pt-BR");
  asked.push(about([medicine]));
  expect(asked).toEqual(["name", "weekdays", "times", "amount", "stock", undefined, undefined]);
  expect(schedulesOf(medicine)).toMatchObject([
    { kind: "times", unit: "week", weekdays: [1], times: [{ time: "08:00", amount: 1 }] },
  ]);
});

test("the answered dose keeps the one typed by hand, and different doses are listed by time", () => {
  const [read] = chatOf(draft({ amount: null }));
  const schedules = read!.draft.schedules.map((schedule) => ({
    ...schedule,
    times: schedule.times.map((row, at) => (at === 0 ? { ...row, amount: "2" } : row)),
  }));
  const { draft: whole } = withAmount({ ...read!, draft: { ...read!.draft, schedules } }, 1, "en");
  const checked = createInput(whole, "medicine", today);
  if (!checked.ok) throw new Error("The medicine should be complete.");
  const facts = factsOf(translator("en"), "en", (time) => time, whole, checked.input);
  expect(facts).toContainEqual({
    label: "Times",
    value: "Every day at 08:00 (2 pills) and 20:00 (1 pill)",
  });
});

test("when a second medicine is missing something, the question is about that one", () => {
  const medicines = chatOf(draft(), draft({ name: "Metformina", times: [] }));
  expect(nextQuestion(medicines)).toMatchObject({ number: 2, about: "times" });
});

test("only when needed asks no times and no dose", () => {
  const [medicine] = chatOf(draft({ times: [], amount: null }));
  const needed = onlyWhenNeeded(medicine!);
  expect(about([needed])).toBe("stock");
  expect(schedulesOf(needed)).toMatchObject([{ kind: "as_needed" }]);
});

test("the size of a box isn't taken for how many are left", () => {
  const medicines = chatOf(draft({ boxSize: 30 }));
  expect(medicines[0]?.draft).toMatchObject({ boxSize: "30", stock: "" });
  expect(about(medicines)).toBe("stock");
});

test("what is sent back to the AI is what it had read", () => {
  const drafts = [
    draft({ courseDays: 7, stock: 12, boxSize: 30, notes: "em jejum" }),
    draft({ times: ["06:00"], everyHours: 8, amount: 7.5, form: "liquid", unit: "ml" }),
    draft({ repeats: { every: 1, unit: "week", weekdays: [1, 4], cycle: null } }),
    draft({ repeats: { every: 1, unit: "day", weekdays: [], cycle: { onDays: 21, offDays: 7 } } }),
    draft({ asNeeded: true, times: [] }),
  ];
  const medicines = chatOf(...drafts);
  for (const [index, sent] of sentFor(medicines).entries()) {
    expect(drafts[index]).toMatchObject(sent);
  }
  const same = drafts.map((one, index) => ({ ...one, changes: index + 1 }));
  const applied = change(medicines, answered(same));
  expect(applied.changed).toBe(false);
  expect(applied.medicines).toEqual(medicines);
});

test("a correction changes only what it says, and keeps what was edited by hand", () => {
  const [first] = chatOf(draft());
  const edited: ChatMedicine = {
    ...first!,
    draft: {
      ...first!.draft,
      color: "pink",
      schedules: first!.draft.schedules.map((schedule) => ({
        ...schedule,
        label: "antes de comer",
        times: schedule.times.map((row, at) => (at === 1 ? { ...row, amount: "2" } : row)),
      })),
    },
  };
  const { medicines, changed } = change(
    [edited],
    answered([draft({ times: ["09:00", "20:00"], changes: 1 })]),
  );
  expect(changed).toBe(true);
  expect(medicines[0]?.draft.color).toBe("pink");
  expect(schedulesOf(medicines[0]!)).toMatchObject([
    {
      label: "antes de comer",
      times: [
        { time: "09:00", amount: 1 },
        { time: "20:00", amount: 2 },
      ],
    },
  ]);
});

test("a new strength takes the new catalog match, so the old leaflet isn't kept", () => {
  const medicines = chatOf(draft({ name: "Losartana Potássica", catalogCode: "50mg" }));
  const { medicines: corrected } = change(
    medicines,
    answered([
      draft({ name: "Losartana Potássica", strength: "100 mg", catalogCode: "100mg", changes: 1 }),
    ]),
  );
  expect(corrected[0]).toMatchObject({
    draft: { strength: "100 mg" },
    match: { catalogCode: "100mg" },
  });
});

test("a medicine leaves only when the person takes it back, never because the AI left it out", () => {
  const medicines = chatOf(draft(), draft({ name: "Metformina" }));
  expect(change(medicines, answered([])).medicines).toHaveLength(2);
  const { medicines: left } = change(
    medicines,
    answered([draft({ name: "Vitamina D" })], { removed: [1] }),
  );
  expect(left.map(({ draft: { name } }) => name)).toEqual(["Metformina", "Vitamina D"]);
});

test("a plain number answers the dose or the count on the phone, and nothing else does", () => {
  const asks = (topic: "amount" | "stock" | "times") => ({ key: "a", number: 1, about: topic });
  expect(typedNumber(asks("amount"), "1,5", "pt-BR")).toBe(1.5);
  expect(typedNumber(asks("amount"), "0", "pt-BR")).toBeNull();
  expect(typedNumber(asks("stock"), "1.000", "pt-BR")).toBeNull();
  expect(typedNumber(asks("stock"), "0", "pt-BR")).toBe(0);
  expect(typedNumber(asks("stock"), "uns 40", "pt-BR")).toBeNull();
  expect(typedNumber(asks("times"), "8", "pt-BR")).toBeNull();
  expect(typedNumber(undefined, "8", "pt-BR")).toBeNull();
});
