import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { callAt } from "./use-render-again-at.ts";

const start = new Date(2026, 11, 4, 8).getTime();
const day = 24 * 60 * 60_000;

beforeEach(() => {
  vi.useFakeTimers({ now: start });
});

afterEach(() => {
  vi.useRealTimers();
});

test("calls at the moment and not before", async () => {
  const call = vi.fn();
  callAt(start + 10_000, call);
  await vi.advanceTimersByTimeAsync(9_999);
  expect(call).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(call).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(day);
  expect(call).toHaveBeenCalledOnce();
});

test("calls right away for a moment that has passed", async () => {
  const call = vi.fn();
  callAt(start - 1, call);
  await vi.advanceTimersByTimeAsync(0);
  expect(call).toHaveBeenCalledOnce();
});

test("waits out a moment further away than one timeout can wait", async () => {
  const call = vi.fn();
  callAt(start + 40 * day, call);
  await vi.advanceTimersByTimeAsync(40 * day - 1);
  expect(call).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(call).toHaveBeenCalledOnce();
});

test("never calls once cancelled, even midway through a long wait", async () => {
  const soon = vi.fn();
  const far = vi.fn();
  callAt(start + 10_000, soon)();
  const cancelFar = callAt(start + 40 * day, far);
  await vi.advanceTimersByTimeAsync(30 * day);
  cancelFar();
  await vi.advanceTimersByTimeAsync(20 * day);
  expect(soon).not.toHaveBeenCalled();
  expect(far).not.toHaveBeenCalled();
});

test("waits again when the clock says the timeout fired early", async () => {
  const call = vi.fn();
  callAt(start + 10_000, call);
  vi.setSystemTime(start - 5_000);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(call).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(5_000);
  expect(call).toHaveBeenCalledOnce();
});
