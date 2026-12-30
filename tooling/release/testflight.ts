import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { appleAppIdFor } from "./apple-app-ids.ts";
import { iosTag, recordIosTag } from "./app-tags.ts";
import { products } from "./products.ts";

/**
 * Sends a store build to TestFlight, then records it as a tag on this commit, so later releases
 * know which native code people have. Running it again is safe: App Store Connect keeps one upload
 * of each build number.
 */

const usage = `Usage: node tooling/release/testflight.ts --app <${products.join("|")}> --ipa <file> [--rehearse]`;

const run = (command: string, args: readonly string[], input?: Buffer) =>
  execFileSync(command, args, { input, stdio: ["pipe", "pipe", "inherit"] });

/** Reads both kinds of Info.plist, text and binary, on Linux too. */
const plistToJson =
  "import json, plistlib, sys; json.dump(plistlib.loads(sys.stdin.buffer.read()), sys.stdout)";

function readIpa(ipa: string) {
  const info = JSON.parse(
    run(
      "python3",
      ["-c", plistToJson],
      run("unzip", ["-p", ipa, "Payload/*.app/Info.plist"]),
    ).toString(),
  ) as { CFBundleIdentifier: string; CFBundleShortVersionString: string; CFBundleVersion: string };
  const fingerprint = run("unzip", ["-p", ipa, "Payload/*.app/EXUpdates.bundle/fingerprint"]);
  return {
    bundleIdentifier: info.CFBundleIdentifier,
    version: info.CFBundleShortVersionString,
    build: Number(info.CFBundleVersion),
    fingerprint: fingerprint.toString().trim(),
  };
}

try {
  const { values } = parseArgs({
    options: {
      app: { type: "string" },
      ipa: { type: "string" },
      rehearse: { type: "boolean", default: false },
    },
  });
  const product = products.find((name) => name === values.app);
  if (!product || !values.ipa) throw new Error(usage);
  const built = readIpa(values.ipa);
  const expected = appleAppIdFor(product, "production").bundleIdentifier;
  if (built.bundleIdentifier !== expected)
    throw new Error(`${values.ipa} is ${built.bundleIdentifier}, not ${product}'s ${expected}.`);
  const tag = iosTag(product, { ...built, update: 0 });
  if (values.rehearse) {
    console.log(`Rehearsal: ${tag} with fingerprint ${built.fingerprint} wasn't sent.`);
  } else {
    const upload = ["--app", expected, "--ipa", values.ipa, "--if-exists", "skip"];
    execFileSync("asc", ["builds", "upload", ...upload], { stdio: "inherit" });
    recordIosTag(tag, built.fingerprint);
    console.log(`Sent to TestFlight and recorded as ${tag}.`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
