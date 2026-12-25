import { expect, test } from "vitest";
import { exampleAccount } from "../testing/example-product.ts";
import { accountFailure, refusedForEmail } from "./account-failure.ts";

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
