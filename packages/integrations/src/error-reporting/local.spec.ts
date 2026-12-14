import { describe } from "vitest";
import { z } from "zod";
import { testErrorReporting } from "../testing/index.ts";
import { createLocalErrorReporting } from "./local.ts";

const contextSchema = z.object({ where: z.enum(["screen", "app"]), fatal: z.boolean() });

describe("local error reporting", () => {
  testErrorReporting(
    () => createLocalErrorReporting(contextSchema),
    [
      { where: "screen", fatal: false },
      { where: "app", fatal: true },
    ],
    "local",
  );
});
