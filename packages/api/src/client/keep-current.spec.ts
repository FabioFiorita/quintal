import { focusManager } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { RefusedError } from "./errors.ts";
import { keepCurrent } from "./keep-current.ts";

function returnToApp() {
  focusManager.setFocused(false);
  focusManager.setFocused(true);
}

test("writes at the start, when the app returns and after each change, one at a time, and reports only what won't pass by itself", async () => {
  let changed = () => {};
  const waiting: { settle: () => void; refuse: (error: Error) => void }[] = [];
  const write = vi.fn(
    () => new Promise<void>((settle, refuse) => void waiting.push({ settle, refuse })),
  );
  const report = vi.fn<(error: unknown) => void>();
  const stopFollowing = vi.fn();
  const keeping = keepCurrent(write, {
    ready: Promise.resolve(),
    follow: [
      (refresh) => {
        changed = refresh;
        return stopFollowing;
      },
    ],
    report,
  });
  await vi.waitFor(() => expect(write).toHaveBeenCalledTimes(1));

  changed();
  returnToApp();
  expect(write).toHaveBeenCalledTimes(1);
  waiting[0]?.refuse(new TypeError("Failed to fetch"));
  await vi.waitFor(() => expect(write).toHaveBeenCalledTimes(2));
  expect(report).not.toHaveBeenCalled();

  const broken = new RefusedError("Product", 400, { error: "invalid_request" });
  waiting[1]?.refuse(broken);
  await vi.waitFor(() => expect(report).toHaveBeenCalledExactlyOnceWith(broken));

  returnToApp();
  await vi.waitFor(() => expect(write).toHaveBeenCalledTimes(3));
  waiting[2]?.settle();
  keeping.stop();
  returnToApp();
  expect(stopFollowing).toHaveBeenCalledOnce();
  expect(write).toHaveBeenCalledTimes(3);
});
