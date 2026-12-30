import { test } from "vitest";
import { askNobody } from "../../../tooling/verify/ai-cases.ts";
import { cases } from "./real-ai.ts";

test.each(cases)("$id tells a right answer from a wrong one", async ({ run }) => {
  await run(askNobody);
});
