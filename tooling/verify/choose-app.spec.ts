import { expect, test, vi } from "vitest";
import { apps as desktopApps } from "../../.agents/skills/verify-desktop/cli.ts";
import { apps as mobileApps } from "../../.agents/skills/verify-mobile/cli.ts";
import { apps as siteApps } from "../../.agents/skills/verify-site/cli.ts";
import { apps as webApps } from "../../.agents/skills/verify-web/cli.ts";
import { chooseApp, runForApp } from "./choose-app.ts";
import { VerifyDesktop } from "./desktop.ts";
import { featuresCommand } from "./verify-cli.ts";
import { VerifyWeb } from "./web.ts";

const apps = { tastik: "Tastik", capshug: "Capshug" };

const screensOf = async (app: keyof typeof mobileApps) =>
  ((await featuresCommand(mobileApps[app].features).run([], "")) as { screens: string[] }).screens;
const mobileScreens = { tastik: await screensOf("tastik"), capshug: await screensOf("capshug") };

async function refusal(run: () => Promise<number>) {
  const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
  try {
    const code = await run();
    return { code, stderr: errors.mock.calls.map((call) => call.join(" ")) };
  } finally {
    errors.mockRestore();
  }
}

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

test("verify-mobile lists each app's own screens", () => {
  expect(mobileScreens.tastik).toContain("lists");
  expect(mobileScreens.capshug).toContain("medicines");
});

test("each surface skill refuses an app it doesn't know and names the ones it does", () => {
  function refuses<App>(name: string, known: Readonly<Record<string, App>>, names: string) {
    expect(() => chooseApp(name, ["--app", "nope", "features"], known)).toThrow(
      `${name} has no app "nope". Use --app <${names}>.`,
    );
  }
  refuses("verify-mobile", mobileApps, "tastik|capshug");
  refuses("verify-web", webApps, "tastik");
  refuses("verify-site", siteApps, "tastik|capshug");
  refuses("verify-desktop", desktopApps, "tastik");
});

test("a skill's command prints the refusal and fails without running", async () => {
  const argv = process.argv;
  process.argv = [argv[0]!, "cli.ts", "--app", "nope", "features"];
  const ran: string[] = [];
  try {
    expect(
      await refusal(() =>
        runForApp("verify-web", webApps, async (_app, _args, name) => {
          ran.push(name);
          return 0;
        }),
      ),
    ).toEqual({ code: 1, stderr: ['verify-web has no app "nope". Use --app <tastik>.'] });
  } finally {
    process.argv = argv;
  }
  expect(ran).toEqual([]);
});

test("--server and --packaged still belong only to start", async () => {
  expect(
    await refusal(() => VerifyWeb.cli("tastik", webApps.tastik, ["stop", "--server"])),
  ).toEqual({ code: 1, stderr: ["Use --server only with start."] });
  for (const flag of ["--packaged", "--server"]) {
    expect(
      await refusal(() => VerifyDesktop.cli("tastik", desktopApps.tastik, ["status", flag])),
    ).toEqual({ code: 1, stderr: ["Use --packaged or --server only with start."] });
  }
});
