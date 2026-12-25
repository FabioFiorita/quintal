import { productErrors } from "@quintal/api/client";
import { expect, test } from "vitest";
import { exampleAccount } from "../testing/example-product.ts";
import { accountFailure, accountProblem, refusedForEmail } from "./account-failure.ts";

const { failures } = exampleAccount;

test("names what the account server refused, and whether the email field is to blame", () => {
  const taken = failures.refused(422, { error: "email_taken" });
  const wrong = failures.refused(401, { error: "wrong_email_or_password" });
  expect([taken, wrong].map(accountFailure)).toEqual(["email_taken", "wrong_email_or_password"]);
  expect([taken, wrong].map(refusedForEmail)).toEqual([true, false]);
});

test("any other failure isn't about the account", () => {
  const others = [
    failures.refused(401, { error: "not_signed_in" }),
    failures.malformed(200, "no body"),
    null,
  ];
  expect(others.map(accountFailure)).toEqual([undefined, undefined, undefined]);
  expect(others.map(refusedForEmail)).toEqual([false, false, false]);
});

test("picks the sentence for what went wrong, and the general one for anything it doesn't know", () => {
  const { OfflineError } = productErrors("Example");
  expect(accountProblem(failures.refused(422, { error: "email_taken" }))).toBe(
    "signIn.error.email_taken",
  );
  expect(accountProblem(new OfflineError())).toBe("offline.needsConnection");
  expect(accountProblem(failures.refused(401, { error: "not_signed_in" }))).toBe(
    "error.notSignedIn",
  );
  expect(accountProblem(new TypeError("Network request failed"))).toBe("app.unexpectedError");
});
