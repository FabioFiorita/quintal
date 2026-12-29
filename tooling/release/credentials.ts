import { noCapabilitySync, runCommand, type Run } from "./build.ts";
import { phoneApps, type PhoneApp } from "./eas-profile.ts";

/**
 * The one way to set up iOS credentials. Setting up build credentials syncs capabilities the same
 * way a build does, so it runs with EXPO_NO_CAPABILITY_SYNC=1 for the same reason (build.ts).
 */
export interface CredentialsOptions {
  readonly app: PhoneApp;
  readonly easArgs: readonly string[];
}

const usage = `Usage: node tooling/release/credentials.ts --app <${phoneApps.join("|")}> [options for EAS credentials]`;

export function parseCredentialsArgs(argv: readonly string[]): CredentialsOptions {
  let app: string | undefined;
  const easArgs: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index] ?? "";
    const [flag = "", inline] = argument.split(/=(.*)/s);
    if (flag === "--app") app = inline ?? argv[++index];
    else if (flag === "--platform" || flag === "-p")
      throw new Error(
        `${flag} is set by this script: it sets up iOS credentials only, since Android doesn't ship. ${usage}`,
      );
    else easArgs.push(argument);
  }
  if (!phoneApps.includes(app as PhoneApp))
    throw new Error(`Name the app with --app ${phoneApps.join(" or ")}. ${usage}`);
  return { app: app as PhoneApp, easArgs };
}

export function manageCredentials(
  options: CredentialsOptions,
  {
    mobile,
    shell,
    run = runCommand,
  }: { mobile: URL; shell: Readonly<Record<string, string | undefined>>; run?: Run },
): number {
  return (
    run("eas", ["credentials", "--platform", "ios", ...options.easArgs], {
      cwd: mobile,
      env: { ...shell, ...noCapabilitySync },
    }).status ?? 1
  );
}

if (import.meta.main) {
  try {
    const options = parseCredentialsArgs(process.argv.slice(2));
    process.exitCode = manageCredentials(options, {
      mobile: new URL(`../../apps/${options.app}/mobile/`, import.meta.url),
      shell: process.env,
    });
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
