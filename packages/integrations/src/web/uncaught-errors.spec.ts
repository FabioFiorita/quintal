import { expect, test } from "vitest";
import { reportUncaughtPageErrors } from "./uncaught-errors.ts";

test("reports a thrown error, the browser's message when there is no error, and a rejected promise", () => {
  const reported: unknown[] = [];
  reportUncaughtPageErrors((error, from) => reported.push([error, from]));
  const thrown = new Error("The list didn't open");
  const rejected = Promise.reject(new Error("Lost the connection"));
  rejected.catch(() => {});

  window.dispatchEvent(new ErrorEvent("error", { error: thrown, message: thrown.message }));
  window.dispatchEvent(new ErrorEvent("error", { message: "Script error." }));
  window.dispatchEvent(
    new PromiseRejectionEvent("unhandledrejection", { promise: rejected, reason: "offline" }),
  );

  expect(reported).toEqual([
    [thrown, "error"],
    ["Script error.", "error"],
    ["offline", "promise"],
  ]);
});
