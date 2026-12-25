import { expect, test } from "vitest";
import { exampleEventSchemas } from "../testing/index.ts";
import { keepReportingOnDevice } from "./kept-on-device.ts";

const example = { name: "Example", key: undefined, eventSchemas: exampleEventSchemas };

test("refuses a PostHog key, naming the product's setting", () => {
  expect(() => keepReportingOnDevice({ ...example, key: "phc_example" })).toThrow(
    "EXPO_PUBLIC_EXAMPLE_INTEGRATIONS=development",
  );
});
