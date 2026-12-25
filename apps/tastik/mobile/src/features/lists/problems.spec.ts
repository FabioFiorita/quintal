import { TastikApiError } from "@tastik/client";
import type { Translate } from "@tastik/i18n";
import { expect, test } from "vitest";
import { problemMessage } from "./problems.ts";

test("a change that didn't save says so, unless the server named why", () => {
  const t = ((key: string) => key) as unknown as Translate;
  const saving = (error: unknown) => problemMessage(t, error, "lists.saveFailure");
  expect(saving(new TypeError("Network request failed"))).toBe("lists.saveFailure");
  expect(saving(new TastikApiError(500, { error: "some_future_code" } as never))).toBe(
    "lists.saveFailure",
  );
  expect(saving(new TastikApiError(429, { error: "too_many_changes" } as never))).toBe(
    "lists.tooManyChanges",
  );
});
