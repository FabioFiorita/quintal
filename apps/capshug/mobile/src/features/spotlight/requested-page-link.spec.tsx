import { expect, test } from "vitest";
import { redirectSystemPath } from "../../app/+native-intent.ts";
import { requestedPageLink } from "./requested-page-link.ts";

test("SYS-8: a medicine tapped in Spotlight enters Capshug as a link that +native-intent passes to its page", () => {
  const link = requestedPageLink("/medicines/abc");
  expect(link).toBe("capshug://medicines/abc");
  expect(redirectSystemPath({ path: link, initial: true })).toBe(link);
  expect(redirectSystemPath({ path: link, initial: false })).toBe(link);
});
