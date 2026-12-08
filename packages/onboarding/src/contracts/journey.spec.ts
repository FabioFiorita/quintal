import { describe, expect, test } from "vitest";
import { defineOnboarding, foundUsQuestion } from "./index.ts";
import {
  back,
  begin,
  canGoBack,
  choose,
  finish,
  next,
  opened,
  pick,
  place,
  progressSchedule,
  reachedAccount,
  resume,
  saved,
  finishAccount,
  skip,
  viewed,
  type Journey,
} from "./journey.ts";

const flow = defineOnboarding({
  id: "plan",
  steps: [
    { kind: "promise", id: "promise" },
    { kind: "question", id: "goal", choice: "one", options: ["a", "b"] },
    { kind: "progress", id: "building", milliseconds: 1000 },
    { kind: "reveal", id: "plan" },
    { kind: "account", id: "save" },
    { kind: "paywall", id: "paywall" },
  ],
});

const skippable = defineOnboarding({ ...flow, id: "skippable", skippable: true });

function at(position: number, answers: Journey["answers"] = {}): Journey {
  return { ...begin(), position, answers };
}

describe("moving through an onboarding", () => {
  test("starts on the first step", () => {
    expect(begin()).toMatchObject({ position: 0, answers: {}, failures: 0, finished: false });
    expect(opened(flow, begin(), false)).toEqual([
      { event: "onboarding_started", properties: { flow: "plan", step_count: 6 } },
      {
        event: "onboarding_step_viewed",
        properties: { flow: "plan", step: "promise", kind: "promise", position: 1, step_count: 6 },
      },
    ]);
  });

  test("moves on, remembers when it entered the step and reports the view", () => {
    expect(next(flow, begin(), 1234)).toEqual({
      journey: { ...begin(), position: 1, enteredAt: 1234 },
      events: [viewed(flow, 1)],
    });
  });

  test("holds on a question until its answer is valid, counting each failed try", () => {
    const first = next(flow, at(1), 10);
    expect(first).toEqual({ journey: { ...at(1), problem: "missing", failures: 1 }, events: [] });
    const second = next(flow, first.journey, 20);
    expect(second.journey).toMatchObject({ position: 1, problem: "missing", failures: 2 });

    const answered = pick(second.journey, "goal", ["b"]);
    expect(answered.problem).toBeUndefined();
    expect(next(flow, answered, 30)).toEqual({
      journey: { ...answered, position: 2, enteredAt: 30 },
      events: [
        {
          event: "onboarding_question_answered",
          properties: { flow: "plan", step: "goal" },
        },
        viewed(flow, 2),
      ],
    });
  });

  test("goes back past the progress step and keeps the answers", () => {
    const reveal = at(3, { goal: ["a"] });
    expect(canGoBack(flow, reveal)).toBe(true);
    expect(back(flow, reveal, 50)).toEqual({
      journey: { ...reveal, position: 1, enteredAt: 50 },
      events: [viewed(flow, 1)],
    });
  });

  test("has no way back from the first step or the paywall", () => {
    expect(canGoBack(flow, begin())).toBe(false);
    expect(back(flow, begin(), 50)).toEqual({ journey: begin(), events: [] });
    expect(canGoBack(flow, at(5))).toBe(false);
    expect(next(flow, at(5), 50)).toEqual({ journey: at(5), events: [] });
  });

  test("skips to the account step only when the product allows it, never past it", () => {
    expect(skip(flow, at(1), 60)).toEqual({ journey: at(1), events: [] });
    expect(skip(skippable, at(1, { goal: ["a"] }), 60)).toEqual({
      journey: { ...at(4, { goal: ["a"] }), enteredAt: 60 },
      events: [
        {
          event: "onboarding_skipped",
          properties: { flow: "skippable", step: "goal", position: 2 },
        },
        viewed(skippable, 4),
      ],
    });
    expect(skip(skippable, at(4), 60).events).toEqual([]);
    expect(skip(skippable, at(5), 60).events).toEqual([]);
  });

  test("completes once, and only from the paywall", () => {
    expect(finish(flow, at(4)).events).toEqual([]);
    const done = finish(flow, at(5));
    expect(done.events).toEqual([{ event: "onboarding_completed", properties: { flow: "plan" } }]);
    expect(finish(flow, done.journey).events).toEqual([]);
  });
});

describe("answers in the funnel", () => {
  const found = defineOnboarding({
    id: "found",
    steps: [
      { kind: "promise", id: "promise" },
      { kind: "question", id: "goal", choice: "one", options: ["a", "b"] },
      foundUsQuestion,
      { kind: "account", id: "save" },
      { kind: "paywall", id: "paywall" },
    ],
  });

  test("reports how people found the product as its code, and no other answer", () => {
    expect(next(found, at(1, { goal: ["a"] }), 10).events[0]).toEqual({
      event: "onboarding_question_answered",
      properties: { flow: "found", step: "goal" },
    });
    expect(next(found, at(2, { goal: ["a"], found_us: ["tiktok"] }), 20).events[0]).toEqual({
      event: "onboarding_question_answered",
      properties: { flow: "found", step: "found_us", answer: "tiktok" },
    });
  });
});

describe("the account step", () => {
  test("waits for an account: Continue does nothing there", () => {
    expect(next(flow, at(4, { goal: ["a"] }), 70)).toEqual({
      journey: at(4, { goal: ["a"] }),
      events: [],
    });
  });

  test("moves to the paywall once an account exists, naming how it was made", () => {
    const chosen = choose(at(4, { goal: ["a"] }), "google");
    expect(finishAccount(flow, chosen, 80)).toEqual({
      journey: { ...chosen, position: 5, enteredAt: 80 },
      events: [
        {
          event: "onboarding_account_completed",
          properties: { flow: "plan", step: "save", method: "google" },
        },
        viewed(flow, 5),
      ],
    });
    expect(finishAccount(flow, at(4), 80).events[0]).toEqual({
      event: "onboarding_account_completed",
      properties: { flow: "plan", step: "save" },
    });
    expect(finishAccount(flow, at(3), 80)).toEqual({ journey: at(3), events: [] });
  });
});

describe("a device that left the flow", () => {
  const now = { now: 90 };

  test("keeps only the step, the answers and how the person chose to sign in", () => {
    const journey = { ...choose(at(4, { goal: ["b"] }), "email"), failures: 3, enteredAt: 5 };
    expect(saved(flow, journey)).toEqual({
      step: "save",
      answers: { goal: ["b"] },
      method: "email",
    });
    expect(saved(flow, at(1))).toEqual({ step: "goal", answers: {} });
  });

  test("picks up at the step it left, telling analytics it resumed rather than started", () => {
    const back = resume(
      flow,
      { step: "plan", answers: { goal: ["a"] } },
      { accountReady: false, ...now },
    );
    expect(back).toEqual({ ...at(3, { goal: ["a"] }), enteredAt: 90 });
    expect(opened(flow, back, true)).toEqual([viewed(flow, 3)]);
  });

  test("reopens on the account step when it reached it, and on the paywall only with an account", () => {
    const atPaywall = { step: "paywall", answers: { goal: ["a"] }, method: "apple" };
    expect(resume(flow, atPaywall, { accountReady: false, ...now })).toMatchObject({
      position: 4,
      method: "apple",
    });
    expect(resume(flow, atPaywall, { accountReady: true, ...now })).toMatchObject({ position: 5 });
    expect(
      resume(flow, { step: "save", answers: { goal: ["a"] } }, { accountReady: false, ...now }),
    ).toMatchObject({ position: 4 });
  });

  test("starts over from nothing, an unknown step or a value an earlier version kept", () => {
    for (const stored of [null, undefined, "finished", { step: "gone", answers: {} }]) {
      expect(resume(flow, stored, { accountReady: false, ...now })).toEqual(begin());
    }
  });

  test("asks again a question whose answer no longer fits the flow", () => {
    expect(
      resume(
        flow,
        { step: "save", answers: { goal: ["z"], old: ["x"] } },
        { accountReady: false, ...now },
      ),
    ).toEqual({ ...at(1), enteredAt: 90 });
  });

  test("a pick-any question left empty counts as answered, so a device that quit later reopens where it left", () => {
    const pickAny = defineOnboarding({
      id: "pick_any",
      steps: [
        { kind: "promise", id: "promise" },
        { kind: "question", id: "worries", choice: "many", min: 0, options: ["a", "b"] },
        { kind: "reveal", id: "plan" },
        { kind: "account", id: "save" },
        { kind: "paywall", id: "paywall" },
      ],
    });
    const moved = next(pickAny, at(1), 50).journey;
    expect(moved.position).toBe(2);
    const left = saved(pickAny, { ...moved, position: 3 });
    expect(left.answers).toEqual({ worries: [] });
    expect(resume(pickAny, left, { accountReady: false, ...now }).position).toBe(3);
  });

  test("knows when signing in should pick the flow up rather than skip it", () => {
    expect(reachedAccount(flow, { step: "save", answers: {} })).toBe(true);
    expect(reachedAccount(flow, { step: "paywall", answers: {} })).toBe(true);
    expect(reachedAccount(flow, { step: "plan", answers: {} })).toBe(false);
    expect(reachedAccount(flow, null)).toBe(false);
    expect(reachedAccount(flow, "finished")).toBe(false);
  });
});

describe("form steps the product fills in", () => {
  const medicine = defineOnboarding({
    id: "medicine",
    steps: [
      { kind: "promise", id: "promise" },
      { kind: "form", id: "name" },
      { kind: "form", id: "times" },
      { kind: "form", id: "stock", optional: true },
      { kind: "demo", id: "take" },
      { kind: "question", id: "worries", choice: "many", options: ["a", "b"] },
      { kind: "account", id: "save" },
      { kind: "paywall", id: "paywall" },
    ],
  });
  const now = { now: 70 };

  test("holds on a form step until the product says its fields are done, marking it checked so the fields show their problems", () => {
    const held = next(medicine, at(1), 10, { ready: false });
    expect(held).toEqual({ journey: { ...at(1), checked: true, failures: 1 }, events: [] });
    const moved = next(medicine, held.journey, 20, { ready: true });
    expect(moved.journey).toMatchObject({ position: 2, checked: false, failures: 1 });
    expect(moved.events).toEqual([viewed(medicine, 2)]);
    expect(moved.events.map(({ event }) => event)).not.toContain("onboarding_question_answered");
  });

  test("holds on a demo step until the person has tried it, so Continue can't skip the product working", () => {
    const held = next(medicine, at(4), 10, { ready: false });
    expect(held).toEqual({ journey: { ...at(4), checked: true, failures: 1 }, events: [] });
    expect(next(medicine, held.journey, 20).journey).toMatchObject({ position: 5, checked: false });
  });

  test("steps over a step the product leaves out, both ways, and counts the bar without it", () => {
    const leftOut = ["times"];
    const moved = next(medicine, at(1), 10, { leftOut });
    expect(moved.journey.position).toBe(3);
    expect(moved.events).toEqual([viewed(medicine, 3)]);
    expect(back(medicine, moved.journey, 20, leftOut).journey.position).toBe(1);
    expect(place(medicine, 3, leftOut)).toEqual({ position: 2, count: 6 });
    expect(place(medicine, 3)).toEqual({ position: 3, count: 7 });
  });

  test("reopens on the first form step the product no longer has, so the demo never opens without what it shows", () => {
    const left = { step: "take", answers: {} };
    expect(
      resume(medicine, left, { accountReady: false, ...now, stepDone: (step) => step !== "times" }),
    ).toMatchObject({ position: 2 });
    expect(
      resume(medicine, left, { accountReady: false, ...now, stepDone: () => true }),
    ).toMatchObject({ position: 4 });
  });

  test("reopens past a step the product now leaves out, and never asks for its fields", () => {
    expect(
      resume(
        medicine,
        { step: "times", answers: {} },
        { accountReady: false, ...now, leftOut: ["times"], stepDone: (step) => step !== "times" },
      ),
    ).toMatchObject({ position: 3 });
  });
});

describe("the progress step", () => {
  test("shows one more line each share of its time, then lets people go on", () => {
    const schedule = progressSchedule(2000, 2, 100);
    expect(schedule.count).toBe(2);
    expect([100, 1099, 1100, 2099, 2100, 9000].map(schedule.ticksAt)).toEqual([0, 0, 1, 1, 2, 2]);
    expect([0, 1, 2].map(schedule.nextAt)).toEqual([1100, 2100, null]);
  });

  test("waits its whole time even without lines", () => {
    const schedule = progressSchedule(1500, 0, 0);
    expect([1499, 1500].map(schedule.ticksAt)).toEqual([0, 1]);
    expect(schedule.nextAt(0)).toBe(1500);
  });
});
