import { expect, test } from "vitest";
import type { Run } from "./build.ts";
import { manageCredentials, parseCredentialsArgs } from "./credentials.ts";

test("keeps --app and hands the rest to EAS credentials", () => {
  expect(parseCredentialsArgs(["--app=capshug", "--profile", "preview"])).toEqual({
    app: "capshug",
    easArgs: ["--profile", "preview"],
  });
  expect(() => parseCredentialsArgs(["--app", "hello"])).toThrow("Name the app with --app");
  expect(() => parseCredentialsArgs(["--app", "tastik", "-p", "android"])).toThrow(
    "-p is set by this script",
  );
});

test("sets up iOS credentials with capability sync off, whatever the shell says", () => {
  const calls: { command: string; args: readonly string[]; env: Record<string, unknown> }[] = [];
  const run: Run = (command, args, { env }) => {
    calls.push({ command, args, env });
    return { status: 0 };
  };
  expect(
    manageCredentials(parseCredentialsArgs(["--app", "tastik"]), {
      mobile: new URL("../../apps/tastik/mobile/", import.meta.url),
      shell: { EXPO_NO_CAPABILITY_SYNC: "0", EXPO_TOKEN: "token" },
      run,
    }),
  ).toBe(0);
  expect(calls).toEqual([
    {
      command: "eas",
      args: ["credentials", "--platform", "ios"],
      env: { EXPO_NO_CAPABILITY_SYNC: "1", EXPO_TOKEN: "token" },
    },
  ]);
});
