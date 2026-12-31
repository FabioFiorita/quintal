import { beforeEach, expect, test } from "vitest";
import { page } from "vitest/browser";
import WelcomeRoute from "../../app/welcome.tsx";
import { onboarding } from "../../kept.ts";
import { session, useTestScreen } from "../../testing/screen.tsx";

const { draw } = useTestScreen();
const heading = () => page.getByRole("heading").first();
const button = (name: string) => page.getByRole("button", { name, exact: true });

beforeEach(async () => {
  await Promise.all([onboarding.forget(), session.set(null)]);
});

test("a new person sends a claim back, sees how it goes and makes an account", async () => {
  const email = `new-${crypto.randomUUID()}@example.com`;
  draw(<WelcomeRoute />);
  await expect.element(heading()).toHaveTextContent("Know what your agent changed");
  await button("Get started").click();

  await expect.element(heading()).toHaveTextContent("Which agents write your code?");
  await button("Continue").click();
  await expect.element(page.getByText("Pick one to go on.")).toBeVisible();
  await page.getByRole("checkbox", { name: "Codex", exact: true }).click();
  await button("Continue").click();

  await expect.element(heading()).toHaveTextContent("Try it on a small change");
  await button("Continue").click();
  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent("Open the one that isn't proven and send it back to go on.");
  await button("A late cancellation is refused").click();
  await button("Send it back").click();
  await expect.element(page.getByText("Codex is on it")).toBeVisible();
  await expect.element(page.getByText("The time is checked first now.")).toBeVisible();
  await button("Continue").click();

  await expect.element(heading()).toHaveTextContent("What makes reviewing hard?");
  await button("Continue").click();
  await button("Google").click();
  await button("Continue").click();

  await expect.element(page.getByText("Codex writes the review")).toBeVisible();
  await button("Create account").click();
  await expect.element(heading()).toHaveTextContent("Create your account");
  await page.getByLabelText("Email").fill(email);
  await page.getByLabelText("Password").fill("correct horse battery");
  await button("Create account").click();

  await expect.element(heading()).toHaveTextContent("Check your email");
  await button("I've confirmed").click();
  await expect.element(page.getByText(/Not confirmed yet/)).toBeVisible();
});
