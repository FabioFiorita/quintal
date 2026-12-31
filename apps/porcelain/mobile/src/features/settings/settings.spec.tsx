import { beforeEach, expect, test } from "vitest";
import { page } from "vitest/browser";
import HomeRoute from "../../app/index.tsx";
import LookRoute from "../../app/account/look.tsx";
import MergedReviewsRoute from "../../app/account/merged.tsx";
import SettingsRoute from "../../app/account/index.tsx";
import SignInRoute from "../../app/sign-in.tsx";
import VerifyEmailRoute from "../../app/verify-email.tsx";
import { look, session } from "../../kept.ts";
import { porcelain, queries } from "../../porcelain.ts";
import { useTestScreen } from "../../testing/screen.tsx";

const { show, draw } = useTestScreen();

beforeEach(async () => {
  await Promise.all([look.forget(), session.forget()]);
});

test("speaks the language chosen, and signing out asks for the account again", async () => {
  await show(<LookRoute />);
  await page.getByRole("button", { name: "Português (Brasil)" }).click();
  draw(<SettingsRoute />);
  await expect.element(page.getByText("ana@example.com")).toBeVisible();
  await page.getByRole("button", { name: "Sair", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Sair", exact: true }).click();
  await expect.poll(session.current).toBeNull();
  draw(<SignInRoute />);
  await expect.element(page.getByRole("button", { name: "Entrar", exact: true })).toBeVisible();
});

test("a new account waits for its email to be confirmed", async () => {
  const email = `new-${crypto.randomUUID()}@example.com`;
  draw(<SignInRoute />);
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabelText("Email").fill(email);
  await page.getByLabelText("Password").fill("correct horse battery");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect.poll(session.current).toEqual(expect.any(String));
  draw(<VerifyEmailRoute />);
  await expect.element(page.getByText(/We sent a confirmation link to/)).toBeVisible();
  await page.getByRole("button", { name: "I've confirmed" }).click();
  await expect.element(page.getByText(/Not confirmed yet/)).toBeVisible();
});

test("a wrong password says so, the right one opens the reviews, and an ended session closes them", async () => {
  draw(<SignInRoute />);
  await page.getByLabelText("Email").fill("ana@example.com");
  await page.getByLabelText("Password").fill("not her password");
  const signIn = page.getByRole("button", { name: "Sign in", exact: true });
  await signIn.click();
  await expect.element(page.getByText(/password/i).nth(1)).toBeVisible();
  await page.getByLabelText("Password").fill("correct horse battery");
  await signIn.click();
  await expect.poll(session.current).toEqual(expect.any(String));
  draw(<HomeRoute />);
  await expect.element(page.getByText("Needs you")).toBeVisible();
  await session.save("ended-somewhere-else");
  void queries.invalidateQueries();
  await expect.poll(session.current).toBeNull();
});

test("what happens to merged reviews is saved for every device", async () => {
  await show(<MergedReviewsRoute />);
  await page.getByRole("button", { name: "3 months" }).click();
  await expect.poll(async () => (await porcelain.settings()).deleteAfterDays).toBe(90);
});
