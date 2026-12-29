import { expect, test } from "vitest";
import { accountWindow } from "../src/account-window.ts";

const account = "https://account.example.com";
const studio = "https://porcelain-studio.example.com";
const code = "c".repeat(43);

function opened(computer: string | null = null) {
  const kept: string[] = [];
  return { kept, window: accountWindow({ account, computer, keep: (next) => kept.push(next) }) };
}

test("only the account's own page can send the window to a computer", () => {
  const { kept, window } = opened();
  window.follow("https://other.example.com/", `${studio}/#code=${code}`);
  window.follow(`${account}/open/one`, `${studio}/`);
  window.follow(`${account}/open/one`, `http://porcelain-studio.example.com/#code=${code}`);
  expect(kept).toEqual([]);
  expect(window.mayOpen(studio, true)).toBe(false);
  expect(window.page("/topics/one")).toBe(`${account}/`);

  window.follow(`${account}/open/one`, `${studio}/#code=${code}`);
  expect(kept).toEqual([studio]);
  expect(window.mayOpen(`${studio}/#code=${code}`, true)).toBe(true);
  expect(window.page("/topics/one")).toBe(`${studio}/topics/one`);
});

test("the window stays on the account and the computer, and frames only what a visit shows", () => {
  const { window } = opened(studio);
  for (const address of [`${account}/sign-in`, `${studio}/topics/one`]) {
    expect(window.mayOpen(address, true), address).toBe(true);
    expect(window.mayOpen(address, false), address).toBe(false);
  }
  const page = "/api/shown/pass/topics/one/explainer/explainer/index.html";
  expect(window.mayOpen(studio + page, false)).toBe(true);
  for (const address of [
    studio + page,
    `${studio}/api/topics`,
    "https://porcelain-other.example.com/",
    `${studio}.other.example.com/`,
    "https://account.example.com@other.example.com/",
    "nothing",
  ]) {
    expect(window.mayOpen(address, true), address).toBe(false);
  }
  expect(window.mayOpen(account + page, false)).toBe(false);
});
