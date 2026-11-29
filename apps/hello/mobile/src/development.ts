import { createLocalAnalytics } from "@hello/analytics/local";
import type { HelloClient } from "@hello/client";
import { createLocalHelloClient } from "@hello/client/local";
import { createHelloI18n } from "@hello/i18n";
import { randomUUID } from "expo-crypto";
import { addEventListener, getInitialURL, parse } from "expo-linking";

const scenarios = [
  "loading",
  "load-failure",
  "submitting",
  "loaded",
  "long-name",
  "pt-BR",
] as const;
export type Scenario = (typeof scenarios)[number];
const portuguese = createHelloI18n(["pt-BR"]);

let activeScenario: Scenario | undefined;

export const developmentLinks = {
  getScenario: () => activeScenario,
  subscribe(this: void, onChange: () => void) {
    let receivedLink = false;
    let subscribed = true;
    function update(url: string) {
      const verify = parse(url).queryParams?.verify;
      activeScenario = scenarios.find((scenario) => scenario === verify);
      onChange();
    }
    const subscription = addEventListener("url", ({ url }) => {
      receivedLink = true;
      update(url);
    });
    void getInitialURL().then((url) => {
      if (subscribed && !receivedLink && url) update(url);
    });
    return () => {
      subscribed = false;
      subscription.remove();
    };
  },
};

export function developmentSetup(scenario: Scenario | undefined) {
  const i18n = scenario === "pt-BR" ? portuguese : undefined;
  if (!scenario && process.env.EXPO_PUBLIC_HELLO_CLIENT === "real") return;

  const client = createLocalHelloClient({ newId: randomUUID });
  if (scenario === "loading") client.holdNext("listGreetings");
  if (scenario === "load-failure") {
    client.failNext("listGreetings", new Error("Verify list failure."));
  }
  if (scenario === "submitting") client.holdNext("createGreeting");

  const name = scenario === "long-name" ? "W".repeat(80) : "Ada Lovelace";
  const seeded =
    scenario === "loaded" || scenario === "long-name" || scenario === "pt-BR"
      ? client.createGreeting({ name })
      : undefined;

  return {
    client: {
      ...client,
      async listGreetings(signal) {
        await seeded;
        return client.listGreetings(signal);
      },
    } satisfies HelloClient,
    i18n,
  };
}

export function createDevelopmentAnalytics() {
  return createLocalAnalytics((entry) => console.info(`HELLO_ANALYTICS ${JSON.stringify(entry)}`))
    .analytics;
}
