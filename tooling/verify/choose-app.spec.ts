import { expect, test } from "vitest";
import { chooseApp } from "./choose-app.ts";

const apps = { tastik: "Tastik", capshug: "Capshug" };

test("--app picks the app and leaves the command's own arguments", () => {
  expect(chooseApp("verify-mobile", ["--app", "capshug", "start", "--run", "a"], apps)).toEqual({
    name: "capshug",
    app: "Capshug",
    args: ["start", "--run", "a"],
  });
  expect(chooseApp("verify-mobile", ["features", "--app=tastik"], apps)).toMatchObject({
    app: "Tastik",
    args: ["features"],
  });
});

test("a missing, empty, repeated or unknown --app names the apps to choose from", () => {
  expect(() => chooseApp("verify-mobile", ["features"], apps)).toThrow(
    "Choose the app to verify with --app <tastik|capshug>.",
  );
  expect(() => chooseApp("verify-mobile", ["--app", "--run", "a"], apps)).toThrow(
    "Name the app after --app: --app <tastik|capshug>.",
  );
  expect(() => chooseApp("verify-mobile", ["--app", "tastik", "--app=capshug"], apps)).toThrow(
    "Pass --app once.",
  );
  expect(() => chooseApp("verify-mobile", ["--app", "constructor"], apps)).toThrow(
    'verify-mobile has no app "constructor". Use --app <tastik|capshug>.',
  );
});
