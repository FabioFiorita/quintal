import { createHelloClient, type HelloClient } from "@hello/client";
import { createLocalHelloClient } from "@hello/client/local";
import { randomUUID } from "expo-crypto";

export function mobileClient(scenario?: string): HelloClient {
  if (!__DEV__ || (process.env.EXPO_PUBLIC_HELLO_CLIENT === "real" && !scenario)) {
    const url = process.env.EXPO_PUBLIC_HELLO_API_ORIGIN;
    if (!url) throw new Error("Set EXPO_PUBLIC_HELLO_API_ORIGIN for the real mobile client.");
    return createHelloClient(url);
  }

  const client = createLocalHelloClient({ newId: randomUUID });
  if (scenario === "loading") client.holdNext("listGreetings");
  if (scenario === "load-failure")
    client.failNext("listGreetings", new Error("Verify list failure."));
  if (scenario === "submitting") client.holdNext("createGreeting");

  const name =
    scenario === "long-name"
      ? "W".repeat(80)
      : scenario === "loaded" || scenario === "pt-BR"
        ? "Ada Lovelace"
        : undefined;
  const seeded = name ? client.createGreeting({ name }) : undefined;
  return {
    ...client,
    async listGreetings(signal) {
      await seeded;
      return client.listGreetings(signal);
    },
  };
}
