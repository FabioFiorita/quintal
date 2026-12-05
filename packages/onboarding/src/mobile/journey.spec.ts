import { describe, expect, test } from "vitest";
import { defineOnboarding } from "../contracts/index.ts";
import {
  back,
  begin,
  canGoBack,
  finish,
  next,
  pick,
  skip,
  started,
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
    expect(started(flow)).toEqual({
      event: "onboarding_started",
      properties: { flow: "plan", step_count: 5 },
    });
    expect(viewed(flow, 0)).toEqual({
      event: "onboarding_step_viewed",
      properties: { flow: "plan", step: "promise", kind: "promise", position: 1, step_count: 5 },
    });
  });

  test("moves on and remembers when it entered the step", () => {
    expect(next(flow, begin(), 1234)).toEqual({
      journey: { ...begin(), position: 1, enteredAt: 1234 },
      events: [],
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
      ],
    });
  });

  test("goes back past the progress step and keeps the answers", () => {
    const reveal = at(3, { goal: ["a"] });
    expect(canGoBack(flow, reveal)).toBe(true);
    expect(back(flow, reveal, 50)).toEqual({ ...reveal, position: 1, enteredAt: 50 });
  });

  test("has no way back from the first step or the paywall", () => {
    expect(canGoBack(flow, begin())).toBe(false);
    expect(back(flow, begin(), 50)).toEqual(begin());
    expect(canGoBack(flow, at(4))).toBe(false);
    expect(next(flow, at(4), 50)).toEqual({ journey: at(4), events: [] });
  });

  test("skips to the paywall only when the product allows it", () => {
    expect(skip(flow, at(1), 60)).toEqual({ journey: at(1), events: [] });
    expect(skip(skippable, at(1, { goal: ["a"] }), 60)).toEqual({
      journey: { ...at(4, { goal: ["a"] }), enteredAt: 60 },
      events: [
        {
          event: "onboarding_skipped",
          properties: { flow: "skippable", step: "goal", position: 2 },
        },
      ],
    });
    expect(skip(skippable, at(4), 60).events).toEqual([]);
  });

  test("completes once, and only from the paywall", () => {
    expect(finish(flow, at(3)).events).toEqual([]);
    const done = finish(flow, at(4));
    expect(done.events).toEqual([{ event: "onboarding_completed", properties: { flow: "plan" } }]);
    expect(finish(flow, done.journey).events).toEqual([]);
  });
});
