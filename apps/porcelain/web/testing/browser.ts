import { changesSchema } from "@porcelain/contracts";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import playwright, { type Browser, type Page } from "playwright";
import { afterAll, beforeAll, expect, inject, onTestFinished } from "vitest";
import { stepsFor } from "./answers.ts";
import { startWorld } from "./world.ts";

export const folder = mkdtempSync(join(tmpdir(), "porcelain-web-"));
export const pages = inject("pages");
let browser: Browser;
export let world: Awaited<ReturnType<typeof startWorld>>;

beforeAll(async () => {
  [browser, world] = await Promise.all([
    playwright[process.env.PORCELAIN_BROWSER === "webkit" ? "webkit" : "chromium"].launch(),
    startWorld({ folder: join(folder, "world"), pages }),
  ]);
});

afterAll(async () => {
  await browser.close();
  await world.stop();
  rmSync(folder, { recursive: true, force: true });
});

export async function openPage(
  path: string,
  { url } = world,
  viewport = { width: 1440, height: 900 },
) {
  const context = await browser.newContext({
    baseURL: url,
    locale: "en-US",
    viewport,
  });
  onTestFinished(() => context.close());
  context.setDefaultTimeout(10_000);
  const page = await context.newPage();
  const problems: string[] = [];
  const crashes: string[] = [];
  onTestFinished(() => expect(crashes).toEqual([]));
  page.on("pageerror", (error) => crashes.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  await page.goto(path);
  await page.getByRole("heading", { level: 1 }).waitFor();
  return { page, context, problems };
}

export const pathIn = (page: Page) => new URL(page.url()).pathname.replace("/app", "");

export const proofOf = (page: Page) => page.getByRole("complementary", { name: "Proof" });

export async function signIn(page: Page, { person } = world) {
  await page.getByLabel("Email").fill(person.email);
  await page.getByLabel("Password").fill(person.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

export async function writeReview(page: Page, renamed: Readonly<Record<string, string>> = {}) {
  const at = pathIn(page).replace("/review", "/changes");
  const headers = { authorization: `Bearer ${world.daemon.token}` };
  const changes = `${world.daemon.url}/api${at}`;
  const { files } = changesSchema.parse(
    await (await page.request.get(changes, { headers })).json(),
  );
  const groups = stepsFor(files.map(({ path }) => path)).map((group) => ({
    ...group,
    title: renamed[group.title] ?? group.title,
  }));
  await page.request.put(`${changes}/groups`, { headers, data: { groups } });
}
