import { expect, test } from "vitest";
import { exampleAccount } from "../../testing/example-product.ts";
import { accountInput } from "./account-input.ts";

const checked = accountInput(exampleAccount.failures);
const ada = { email: "ada@example.com", password: "correct horse battery" };

test.each([
  ["invalid_email", () => checked.credentials({ ...ada, email: "ada" })],
  ["invalid_password", () => checked.credentials({ ...ada, password: "short" })],
  ["sign_in_expired", () => checked.idToken({ provider: "google", idToken: "" })],
  ["sign_in_expired", () => checked.socialLink({ provider: "apple", returnTo: "" })],
  ["wrong_code", () => checked.twoFactorCode({ code: " " })],
  ["wrong_password", () => checked.password({ password: "" })],
  ["invalid_email", () => checked.resetEmail({ email: "ada" })],
  ["invalid_reset_link", () => checked.newPassword({ token: "", password: ada.password })],
  ["invalid_password", () => checked.newPassword({ token: "token", password: "short" })],
  ["wrong_password", () => checked.passwordChange({ currentPassword: "", newPassword: "short" })],
  ["invalid_password", () => checked.passwordChange({ currentPassword: "a", newPassword: "b" })],
  ["invalid_name", () => checked.name({ name: " " })],
])("says %s before asking the server", (error, check) => {
  expect(check).toThrow(expect.objectContaining({ status: 400, body: { error } }));
});

test("reads a two-factor code typed with spaces", () => {
  expect(checked.twoFactorCode({ code: " 123 456 " })).toBe("123456");
});
