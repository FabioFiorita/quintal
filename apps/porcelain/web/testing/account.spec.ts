import { linkComputerCommand } from "@porcelain/client";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { folder, openPage, pages, pathIn, signIn, world } from "./browser.ts";
import { startWorld } from "./world.ts";

test("signing in opens the page that was asked for, and signing out closes it", async () => {
  const { page, context } = await openPage("/start/signed-out");
  await signIn(page);
  await page
    .getByRole("heading", { name: "Keep the seat while a payment retries", level: 1 })
    .waitFor();
  const cookies = await context.cookies();
  expect(cookies.map(({ httpOnly }) => httpOnly)).not.toContain(false);
  await page.goto("/app/account");
  await page.getByRole("main").getByText(world.person.email).waitFor();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByRole("heading", { name: "Sign in" }).waitFor();
  await page.goto("/");
  await page.getByRole("heading", { name: "Know what your agent changed" }).waitFor();
});

test("a session that ended asks for a sign-in, says why, and returns to the review", async () => {
  const { page, context } = await openPage("/start/review");
  const title = page.getByRole("heading", {
    name: "Keep the seat while a payment retries",
    level: 1,
  });
  await title.waitFor();
  await context.clearCookies();
  await page.getByText("You were signed out. Sign in again to see your reviews.").waitFor();
  await signIn(page);
  await title.waitFor();
  const seen = await page.evaluate("window.__porcelain.analytics()");
  expect(seen).toEqual(
    ["review", "sign_in", "review"].map((screen) => ({
      event: "screen_viewed",
      properties: { screen, locale: "en" },
    })),
  );
});

test("a new account confirms its email before anything opens", async () => {
  const email = "nova@example.com";
  const { page } = await openPage("/start/signed-out");
  await page.getByRole("link", { name: "Create an account" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a-local-password");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await page.getByRole("heading", { name: "Check your email" }).waitFor();
  await page.goto("/app/account");
  await page.getByText(email).waitFor();
  await world.confirmEmail(email);
  await page.getByRole("button", { name: "I've confirmed" }).click();
  await page.getByRole("heading", { name: "Account", level: 1 }).waitFor();
});

test("a new person sends an alert back, makes an account and is shown how to link a computer", async () => {
  const email = "iris@example.com";
  const { page } = await openPage("/");
  const next = () => page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Get started" }).click();
  await page.getByRole("checkbox", { name: "Codex" }).check();
  await next();
  await next();
  await page.getByText("Open the one that's wrong and send it back to go on.").waitFor();
  await page.getByRole("button", { name: "A late cancellation is refused" }).click();
  await page.getByRole("button", { name: "Send it back" }).click();
  await page.getByText("Codex is on it").waitFor();
  await page.getByText("The time is checked first now.").waitFor();
  await next();
  await next();
  await page.getByRole("radio", { name: "Google" }).check();
  await next();
  await page.getByRole("heading", { name: "Codex writes the review" }).waitFor();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a-local-password");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await page.getByRole("heading", { name: "Check your email" }).waitFor();
  await page.reload();
  await page.getByText(email).waitFor();
  await world.confirmEmail(email);
  await page.getByRole("button", { name: "I've confirmed" }).click();
  await page.getByText(linkComputerCommand).waitFor();
});

test("a first visit signs in, and its first project appears by itself", async () => {
  const fresh = await startWorld({ folder: join(folder, "fresh"), pages, fresh: true });
  onTestFinished(() => fresh.stop());
  const { page, problems } = await openPage("/", fresh);
  await page.getByRole("button", { name: "I already have an account" }).click();
  await signIn(page, fresh);
  await page.getByRole("main").getByText("Nothing to review yet").waitFor();
  await page.getByText(/\/porcelain project add/).waitFor();

  await fresh.firstReview();
  await page.getByRole("heading", { name: "Read the tide from the harbor's own gauge" }).waitFor();
  expect(pathIn(page)).toMatch(/^\/topics\/[\w-]+\/review$/);
  expect(problems.filter((problem) => !problem.includes("401"))).toEqual([]);
});

test("what happens to merged reviews is chosen once and stays", async () => {
  const { page } = await openPage("/start/projects");
  const after = page.getByRole("group", { name: "Delete automatically" });
  const saved = () =>
    page.waitForResponse(
      (one) => one.url().endsWith("/settings") && one.request().method() === "PUT",
    );
  await Promise.all([saved(), after.getByRole("button", { name: "1 month" }).click()]);
  await page.reload();
  await after.getByRole("button", { name: "1 month", pressed: true }).waitFor();
});

test("with the computer off nothing new opens, and what is open stays to read", async () => {
  const { page } = await openPage("/start/review");
  const needComputer = [
    page.getByLabel("Find a file"),
    page.getByRole("button", { name: "Approve change" }),
  ];
  for (const one of needComputer) await one.waitFor();
  world.turn("off");
  await page.getByText("workshop is off.").waitFor({ timeout: 15_000 });
  await page.getByText("The seat stays theirs for two more minutes").first().waitFor();
  await page.getByText("I was wrong about this one.").waitFor();
  await expect.poll(() => page.getByRole("button", { name: "Fix it" }).count()).toBe(0);
  await expect.poll(() => page.getByRole("button", { name: "Approve change" }).count()).toBe(0);

  await page.reload();
  await page.getByText("Your computer isn't answering.").nth(1).waitFor();
  world.turn("on");
  await page.getByRole("button", { name: "Try again" }).nth(1).click();
  for (const one of needComputer) await one.waitFor({ timeout: 15_000 });
});

test("theme and language stay after a reload", async () => {
  const { page } = await openPage("/start/preferences");
  const isDark = () => page.evaluate(() => document.documentElement.classList.contains("dark"));
  await expect.poll(isDark).toBe(false);
  await page.getByRole("radio", { name: "Dark" }).click();
  await page.getByRole("button", { name: "Português (Brasil)" }).click();
  await page.getByRole("heading", { name: "Conta", level: 1 }).waitFor();
  await page.reload();
  await page.getByRole("heading", { name: "Conta", level: 1 }).waitFor();
  await expect.poll(isDark).toBe(true);
  await expect.poll(() => page.locator("html").getAttribute("lang")).toBe("pt-BR");
});

test("usage numbers stay off once they are turned off", async () => {
  const { page } = await openPage("/start/preferences");
  const usage = page.getByRole("switch", { name: "Share usage numbers" });
  await expect.poll(() => usage.isChecked()).toBe(true);
  await usage.click();
  await page.reload();
  await expect.poll(() => usage.isChecked()).toBe(false);
});
