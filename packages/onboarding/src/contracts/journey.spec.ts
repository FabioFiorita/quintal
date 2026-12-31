import { describe, expect, test } from "vitest";
import { defineOnboarding } from "./index.ts";
import {
  back,
  begin,
  canGoBack,
  choose,
  next,
  opened,
  pick,
  place,
  resume,
  followAccount,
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

  test("goes back past the progress step and keeps the answers, but never from the paywall", () => {
    const reveal = at(3, { goal: ["a"] });
    expect(canGoBack(flow, reveal)).toBe(true);
    expect(canGoBack(flow, at(5))).toBe(false);
    expect(back(flow, reveal, 50)).toEqual({
      journey: { ...reveal, position: 1, enteredAt: 50 },
      events: [viewed(flow, 1)],
    });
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
});

describe("the account step", () => {
  test("moves to the paywall once an account exists, naming how it was made", () => {
    const chosen = choose(at(4, { goal: ["a"] }), "google");
    expect(followAccount(flow, chosen, "ready", 80)).toEqual({
      journey: { ...chosen, position: 5, enteredAt: 80 },
      events: [
        {
          event: "onboarding_account_completed",
          properties: { flow: "plan", step: "save", method: "google" },
        },
        viewed(flow, 5),
      ],
    });
    expect(followAccount(flow, at(4), "ready", 80).events[0]).toEqual({
      event: "onboarding_account_completed",
      properties: { flow: "plan", step: "save" },
    });
    expect(followAccount(flow, at(3), "ready", 80)).toEqual({ journey: at(3), events: [] });
    expect(followAccount(flow, at(4), "none", 80)).toEqual({ journey: at(4), events: [] });
  });

  test("without a confirm step, an account whose email waits stays on the account step for the app to confirm elsewhere", () => {
    expect(followAccount(flow, at(4), "unconfirmed", 80)).toEqual({ journey: at(4), events: [] });
  });
});

describe("confirming the email of a new account", () => {
  const confirming = defineOnboarding({
    id: "confirming",
    steps: [
      { kind: "promise", id: "promise" },
      { kind: "question", id: "goal", choice: "one", options: ["a", "b"] },
      { kind: "account", id: "save" },
      { kind: "confirm", id: "confirm_email" },
      { kind: "paywall", id: "paywall" },
    ],
  });
  const now = { now: 90 };

  test("an email account moves to the confirm step, counting the account as made", () => {
    const chosen = choose(at(2, { goal: ["a"] }), "email");
    expect(followAccount(confirming, chosen, "unconfirmed", 80)).toEqual({
      journey: { ...chosen, position: 3, enteredAt: 80 },
      events: [
        {
          event: "onboarding_account_completed",
          properties: { flow: "confirming", step: "save", method: "email" },
        },
        viewed(confirming, 3),
      ],
    });
  });

  test("an account that arrives confirmed, as Apple and Google do, goes straight to the paywall", () => {
    const chosen = choose(at(2), "apple");
    expect(followAccount(confirming, chosen, "ready", 80).journey.position).toBe(4);
  });

  test("confirming leaves for the paywall without counting the account twice", () => {
    expect(followAccount(confirming, at(3), "ready", 80)).toEqual({
      journey: { ...at(3), position: 4, enteredAt: 80 },
      events: [viewed(confirming, 4)],
    });
    expect(followAccount(confirming, at(3), "unconfirmed", 80)).toEqual({
      journey: at(3),
      events: [],
    });
  });

  test("signing out on the confirm step, to use another email, goes back to the account step", () => {
    expect(followAccount(confirming, at(3), "none", 80)).toEqual({
      journey: { ...at(3), position: 2, enteredAt: 80 },
      events: [viewed(confirming, 2)],
    });
  });

  test("its only way back is signing out: Back and Continue do nothing there", () => {
    expect(canGoBack(confirming, at(3))).toBe(false);
    expect(back(confirming, at(3), 80)).toEqual({ journey: at(3), events: [] });
    expect(next(confirming, at(3), 80)).toEqual({ journey: at(3), events: [] });
  });

  test("a device that quit while waiting reopens on the confirm step, the account step after signing out, or the plans once the link was opened", () => {
    const waiting = { step: "confirm_email", answers: { goal: ["a"] }, method: "email" };
    expect(resume(confirming, waiting, { account: "unconfirmed", ...now }).position).toBe(3);
    expect(
      resume(confirming, { ...waiting, step: "save" }, { account: "unconfirmed", ...now }).position,
    ).toBe(3);
    expect(resume(confirming, waiting, { account: "none", ...now }).position).toBe(2);
    const confirmedMeanwhile = resume(confirming, waiting, { account: "ready", ...now });
    expect(confirmedMeanwhile.position).toBe(4);
    expect(opened(confirming, confirmedMeanwhile, true)).toEqual([viewed(confirming, 4)]);
  });
});

describe("an app that sells nothing", () => {
  const free = defineOnboarding({
    id: "free",
    steps: [
      { kind: "promise", id: "promise" },
      { kind: "question", id: "goal", choice: "one", options: ["a", "b"] },
      { kind: "account", id: "save" },
      { kind: "confirm", id: "confirm_email" },
    ],
  });
  const completed = { event: "onboarding_completed", properties: { flow: "free" } };

  test("finishes with the account, once, whether it arrives confirmed or is confirmed later", () => {
    const { journey, events } = followAccount(free, at(2), "ready", 80);
    expect(journey).toEqual({ ...at(2), finished: true });
    expect(events).toEqual([
      { event: "onboarding_account_completed", properties: { flow: "free", step: "save" } },
      completed,
    ]);
    expect(followAccount(free, journey, "ready", 90)).toEqual({ journey, events: [] });

    expect(followAccount(free, at(2), "unconfirmed", 80).journey.position).toBe(3);
    expect(followAccount(free, at(3), "ready", 80)).toEqual({
      journey: { ...at(3), finished: true },
      events: [completed],
    });
  });
});

describe("a device that left the flow", () => {
  const now = { now: 90 };

  test("picks up at the step it left, telling analytics it resumed rather than started", () => {
    const back = resume(
      flow,
      { step: "plan", answers: { goal: ["a"] } },
      { account: "none", ...now },
    );
    expect(back).toEqual({ ...at(3, { goal: ["a"] }), enteredAt: 90 });
    expect(opened(flow, back, true)).toEqual([viewed(flow, 3)]);
  });

  test("reopens on the account step when it reached it, and on the paywall only with an account", () => {
    const atPaywall = { step: "paywall", answers: { goal: ["a"] }, method: "apple" };
    expect(resume(flow, atPaywall, { account: "none", ...now })).toMatchObject({
      position: 4,
      method: "apple",
    });
    expect(resume(flow, atPaywall, { account: "unconfirmed", ...now }).position).toBe(4);
    expect(resume(flow, atPaywall, { account: "ready", ...now })).toMatchObject({ position: 5 });
    expect(
      resume(flow, { step: "save", answers: { goal: ["a"] } }, { account: "none", ...now }),
    ).toMatchObject({ position: 4 });
  });

  test("asks again a question whose answer no longer fits the flow", () => {
    expect(
      resume(flow, { step: "save", answers: { goal: ["z"] } }, { account: "none", ...now }),
    ).toEqual({ ...at(1), enteredAt: 90 });
  });

  test("starts over from nothing, an unknown step or a value an earlier version kept", () => {
    for (const stored of [null, undefined, "finished", { step: "gone", answers: {} }]) {
      expect(resume(flow, stored, { account: "none", ...now })).toEqual(begin());
    }
  });
});

describe("form steps the product fills in", () => {
  const medicine = defineOnboarding({
    id: "medicine",
    steps: [
      { kind: "promise", id: "promise" },
      { kind: "form", id: "name" },
      { kind: "form", id: "times" },
      { kind: "form", id: "stock" },
      { kind: "demo", id: "take" },
      { kind: "question", id: "worries", choice: "many", options: ["a", "b"] },
      { kind: "account", id: "save" },
      { kind: "paywall", id: "paywall" },
    ],
  });

  test("holds on a form step until the product says its fields are done, marking it checked so the fields show their problems", () => {
    const held = next(medicine, at(1), 10, { ready: false });
    expect(held).toEqual({ journey: { ...at(1), checked: true, failures: 1 }, events: [] });
    const moved = next(medicine, held.journey, 20, { ready: true });
    expect(moved.journey).toMatchObject({ position: 2, checked: false, failures: 1 });
    expect(moved.events).toEqual([viewed(medicine, 2)]);
    expect(moved.events.map(({ event }) => event)).not.toContain("onboarding_question_answered");
  });

  test("reopens on the first form step not finished yet", () => {
    const left = { step: "take", answers: {} };
    const reopened = (stepDone: (step: string) => boolean) =>
      resume(medicine, left, { account: "none", now: 90, stepDone }).position;
    expect(reopened((step) => step !== "times")).toBe(2);
    expect(reopened(() => true)).toBe(4);
  });

  test("steps over a step the product leaves out, both ways, and counts the bar without it", () => {
    const leftOut = ["times"];
    const moved = next(medicine, at(1), 10, { leftOut });
    expect(moved.journey.position).toBe(3);
    expect(moved.events).toEqual([viewed(medicine, 3)]);
    expect(back(medicine, moved.journey, 20, leftOut).journey.position).toBe(1);
    expect(place(medicine, 3, leftOut)).toEqual({ position: 2, count: 7 });
    expect(place(medicine, 3)).toEqual({ position: 3, count: 8 });
  });
});
