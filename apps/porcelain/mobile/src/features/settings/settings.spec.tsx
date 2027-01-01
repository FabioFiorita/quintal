import { beforeEach, expect, test } from "vitest";
import { page } from "vitest/browser";
import HomeRoute from "../../app/index.tsx";
import LookRoute from "../../app/account/look.tsx";
import MergedReviewsRoute from "../../app/account/merged.tsx";
import ProjectRoute from "../../app/account/project.tsx";
import SettingsRoute from "../../app/account/index.tsx";
import SignInRoute from "../../app/sign-in.tsx";
import { look } from "../../kept.ts";
import { client, session, useTestScreen } from "../../testing/screen.tsx";

const { show, draw } = useTestScreen();

beforeEach(async () => {
  await Promise.all([look.forget(), session.set(null)]);
});

test("speaks the language chosen, and signing out asks for the account again", async () => {
  await show(<LookRoute />);
  await page.getByRole("button", { name: "Português (Brasil)" }).click();
  draw(<SettingsRoute />);
  await expect.element(page.getByText("you@example.com")).toBeVisible();
  await page.getByRole("button", { name: "Sair", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Sair", exact: true }).click();
  await expect.poll(() => session.get()).toBeNull();
  draw(<SignInRoute />);
  await expect.element(page.getByRole("button", { name: "Entrar", exact: true })).toBeVisible();
});

test("a wrong password says so, and the right one opens the reviews", async () => {
  draw(<SignInRoute />);
  await page.getByLabelText("Email").fill("you@example.com");
  await page.getByLabelText("Password").fill("not her password");
  const signIn = page.getByRole("button", { name: "Sign in", exact: true });
  await signIn.click();
  await expect.element(page.getByText(/password/i).nth(1)).toBeVisible();
  await page.getByLabelText("Password").fill("a-local-password");
  await signIn.click();
  await expect.poll(() => session.get()).toEqual(expect.any(String));
  draw(<HomeRoute />);
  await expect.element(page.getByText("Merged", { exact: true })).toBeVisible();
});

test("what happens to merged reviews is saved for every device", async () => {
  await show(<MergedReviewsRoute />);
  await page.getByRole("button", { name: "3 months" }).click();
  await expect.poll(async () => (await client.settings()).deleteAfterDays).toBe(90);
});

test("a project is given its agent and its own account, and goes back to the usual one", async () => {
  await show(<ProjectRoute />, ({ asks }) => ({ projectId: asks.split("/")[2] ?? "" }));
  const save = page.getByRole("button", { name: "Save" });
  const chosen = async () => {
    const projects = await client.projects();
    const project = projects.find(({ name }) => name === "Harbor Tickets");
    return [project?.checker?.agent, project?.checker?.model, project?.codexFolder];
  };
  await expect.poll(chosen).toEqual(["claude", "opus", null]);
  await page.getByRole("button", { name: "Codex" }).click();
  await page.getByRole("button", { name: "Another one" }).click();
  await page.getByPlaceholder("~/.codex-work").fill("~/.codex-work");
  await save.click();
  await expect.poll(chosen, { timeout: 10_000 }).toEqual(["codex", null, "~/.codex-work"]);
  await expect.element(save).not.toHaveAttribute("aria-busy", "true");
  await page.getByRole("button", { name: "The usual one" }).first().click();
  await save.click();
  await expect.poll(chosen, { timeout: 10_000 }).toEqual(["codex", null, null]);
});
