import { describe } from "vitest";
import { createLocalNotifications } from "./local.ts";
import { testNotifications } from "./testing.ts";

describe("local notifications", () => {
  testNotifications((answer, critical) => {
    const phone = createLocalNotifications({
      answer,
      criticalAlerts: critical?.supported ? "not_asked" : "unsupported",
      criticalAnswer: critical?.answer,
    });
    return {
      ...phone,
      delivered: () => phone.delivered().map(({ data }) => data),
    };
  });
});
