import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { phoneTag, recordPhoneTag } from "./app-tags.ts";
import { androidApps } from "./products.ts";

const usage = `Usage: node tooling/release/google-play.ts --app <${androidApps.join("|")}> --id <Expo build> [--rehearse]`;

interface ExpoBuild {
  readonly platform: string;
  readonly distribution: string;
  readonly appVersion: string;
  readonly appBuildVersion: string;
  readonly runtime: { readonly version: string };
}

try {
  const { values } = parseArgs({
    options: {
      app: { type: "string" },
      id: { type: "string" },
      rehearse: { type: "boolean", default: false },
    },
  });
  const product = androidApps.find((name) => name === values.app);
  if (!product || !values.id) throw new Error(usage);
  const cwd = new URL(`../../apps/${product}/mobile/`, import.meta.url);
  const built = JSON.parse(
    execFileSync("eas", ["build:view", values.id, "--json"], { cwd, encoding: "utf8" }),
  ) as ExpoBuild;
  if (built.platform !== "ANDROID" || built.distribution !== "STORE")
    throw new Error(`Expo's build ${values.id} isn't an Android build for the store.`);
  const { version: fingerprint } = built.runtime;
  const tag = phoneTag("android", product, {
    version: built.appVersion,
    build: Number(built.appBuildVersion),
    update: 0,
  });
  if (values.rehearse) {
    console.log(`Rehearsal: ${tag} with fingerprint ${fingerprint} wasn't sent.`);
  } else {
    const submit = ["--platform", "android", "--profile", "production", "--id", values.id];
    execFileSync("eas", ["submit", ...submit, "--wait", "--non-interactive"], {
      cwd,
      stdio: "inherit",
    });
    recordPhoneTag(tag, fingerprint);
    console.log(`Sent to Google Play's internal testing and recorded as ${tag}.`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
