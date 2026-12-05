import { describe } from "vitest";
import { createLocalNotifications } from "./local.ts";
import { testNotifications } from "./testing.ts";

describe("local notifications", () => {
  testNotifications((answer) => {
    const phone = createLocalNotifications({ answer });
    return {
      ...phone,
      delivered: () => phone.delivered().map(({ data }) => data),
    };
  });
});
