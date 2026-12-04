import { describe } from "vitest";
import { commands } from "vitest/browser";
import { createPostHogErrorReporting } from "./posthog.ts";
import { testErrorReporting } from "@quintal/integrations/testing";

describe("PostHog error reporting", () => {
  testErrorReporting(async () => {
    await commands.recordPostHog();
    const reporting = createPostHogErrorReporting("phc_contract_test", {
      host: new URL("/__tastik_posthog", window.location.href).href,
      allowHeadless: true,
    });
    const read = async () =>
      (await commands.readPostHog())
        .filter(({ event }) => event === "$exception")
        .map(({ properties }) => {
          const [exception] = properties["$exception_list"] as { value: string }[];
          return {
            message: exception?.value,
            where: properties["where"],
            screen: properties["screen"],
          };
        });
    return { reporting, read };
  }, [
    { where: "screen", screen: "lists" },
    { where: "promise", screen: "unknown" },
  ]);
});
