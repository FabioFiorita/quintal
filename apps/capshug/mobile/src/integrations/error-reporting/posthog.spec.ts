import { afterAll, afterEach, vi } from "vitest";
import { recordPostHogBatches, stubReactNative } from "../posthog-transport.ts";
import { testErrorReporting } from "./testing.ts";

const hook = stubReactNative();

afterEach(() => vi.unstubAllGlobals());
afterAll(() => hook.deregister());

testErrorReporting(async () => {
  vi.stubGlobal("__DEV__", true);
  const { batches } = recordPostHogBatches();
  const { createPostHogErrorReporting } = await import("./posthog.ts");
  return {
    reporting: createPostHogErrorReporting("phc_mobile_contract_test"),
    read: () =>
      batches
        .filter(({ event }) => event === "$exception")
        .map(({ properties }) => {
          const [exception] = properties["$exception_list"] as { value: string }[];
          return {
            message: exception?.value,
            where: properties["where"],
            fatal: properties["fatal"],
          };
        }),
  };
});
