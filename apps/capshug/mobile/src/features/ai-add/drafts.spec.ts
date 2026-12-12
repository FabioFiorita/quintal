import type { MedicineDraft } from "@capshug/contracts";
import { expect, test } from "vitest";
import { createInput } from "../medicine-form/draft.ts";
import { reviewedDraftOf, reviewedInput, startReview } from "./drafts.ts";

const today = "2026-12-04";

function read(overrides: Partial<MedicineDraft> = {}): MedicineDraft {
  return {
    name: "Losartana",
    strength: "50 mg",
    form: "pill",
    unit: "count",
    amount: 1,
    times: ["08:00", "20:00"],
    everyHours: null,
    courseDays: null,
    boxSize: null,
    notes: null,
    activeIngredient: null,
    catalogCode: null,
    ...overrides,
  };
}

function ids() {
  let made = 0;
  return () => `id-${(made += 1)}`;
}

test("ADD-2: what the AI read fills the form, ready to confirm", () => {
  const draft = reviewedDraftOf(read({ notes: "em jejum" }), ids(), today, "pt-BR");
  expect(draft).toMatchObject({
    name: "Losartana",
    strength: "50 mg",
    form: "pill",
    unit: "count",
    notes: "em jejum",
    stock: "",
    courseEnd: { lastDay: null, stopAt: "" },
    schedules: [
      {
        kind: "times",
        startsOn: today,
        times: [
          { time: "08:00", amount: "1" },
          { time: "20:00", amount: "1" },
        ],
      },
    ],
  });
  expect(createInput(draft, "medicine", today).ok).toBe(true);
});

test("every few hours becomes an interval from the time read, and a course ends after its days", () => {
  const draft = reviewedDraftOf(
    read({
      form: "liquid",
      unit: "ml",
      amount: 7.5,
      times: ["06:00"],
      everyHours: 8,
      courseDays: 7,
    }),
    ids(),
    today,
    "pt-BR",
  );
  expect(draft).toMatchObject({
    unit: "ml",
    courseEnd: { lastDay: "2026-12-10" },
    schedules: [{ kind: "interval", everyHours: "8", times: [{ time: "06:00", amount: "7,5" }] }],
  });
});

test("ADD-5: what the AI couldn't read stays empty instead of a guess", () => {
  const draft = reviewedDraftOf(
    read({ name: null, strength: null, amount: null, times: [] }),
    ids(),
    today,
    "en",
  );
  expect(draft).toMatchObject({
    name: "",
    strength: "",
    schedules: [{ kind: "times", times: [{ time: null, amount: "" }] }],
  });
  expect(createInput(draft, "medicine", today)).toMatchObject({
    ok: false,
    problems: {
      name: { kind: "missingName" },
      "schedules.0.times.0.time": { kind: "missingTime", verb: "take" },
      "schedules.0.times.0.amount": { kind: "dose" },
    },
  });
});

test("ADD-8: an unread form follows the unit that was read", () => {
  const newId = ids();
  expect(reviewedDraftOf(read({ form: null, unit: "ml" }), newId, today, "en")).toMatchObject({
    form: "liquid",
    unit: "ml",
  });
  expect(reviewedDraftOf(read({ form: null, unit: null }), newId, today, "en")).toMatchObject({
    form: "pill",
    unit: "count",
  });
});

test("ADD-4: several drafts open the ones that need something and fold the ready ones", () => {
  const review = startReview(
    [read(), read({ name: "Metformina", times: [] })],
    "photo",
    ids(),
    today,
    "en",
  );
  expect(review.via).toBe("photo");
  expect(review.medicines.map(({ open }) => open)).toEqual([false, true]);
  expect(startReview([read()], "text", ids(), today, "en").medicines[0]?.open).toBe(true);
});

test("ADD-12: a catalog match rides along to the create, and leaves once the name is changed", () => {
  const matched = read({
    name: "Losartana Potássica",
    activeIngredient: "losartana",
    catalogCode: "105830828",
  });
  const [medicine] = startReview([matched], "text", ids(), today, "pt-BR").medicines;
  expect(reviewedInput(medicine!, today)).toMatchObject({
    ok: true,
    input: { name: "Losartana Potássica", activeIngredient: "losartana", catalogCode: "105830828" },
  });
  const renamed = { ...medicine!, draft: { ...medicine!.draft, name: "Remédio da pressão" } };
  const checked = reviewedInput(renamed, today);
  expect(checked.ok && checked.input).not.toHaveProperty("catalogCode");
  expect(checked.ok && checked.input).not.toHaveProperty("activeIngredient");
});
