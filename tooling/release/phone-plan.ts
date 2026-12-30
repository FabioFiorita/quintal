import { appendFileSync } from "node:fs";
import { readEasJson } from "./eas-profile.ts";
import { supportedBuilds, type IosBuild } from "./ios-builds.ts";
import { nativeFingerprint } from "./ota.ts";
import { products } from "./products.ts";
import { storeVersionProblems } from "./store-version.ts";

/**
 * Decides what the release does with the iPhone app, before anything is deployed: an update when a
 * build people have holds the same native code, otherwise a new build for TestFlight.
 */
export function phoneAction(
  requested: string,
  fingerprint: string,
  builds: readonly IosBuild[],
): "update" | "build" {
  if (requested === "build") return "build";
  return builds.some((build) => build.fingerprint === fingerprint) ? "update" : "build";
}

if (import.meta.main) {
  try {
    const { PRODUCT, PHONE = "auto", GITHUB_OUTPUT } = process.env;
    const product = products.find((name) => name === PRODUCT);
    if (!product) throw new Error(`Set PRODUCT to ${products.join(" or ")}.`);
    const mobile = new URL(`../../apps/${product}/mobile/`, import.meta.url);
    const { env } = readEasJson(mobile).build.production ?? {};
    const fingerprint = nativeFingerprint(mobile, {
      ...process.env,
      ...env,
      NODE_ENV: "production",
    });
    const action = phoneAction(PHONE, fingerprint, supportedBuilds(product));
    const problems = action === "build" ? storeVersionProblems(product) : [];
    if (problems.length)
      throw new Error(
        [...problems, "To release only the server and site, choose none for the phone."].join("\n"),
      );
    if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `action=${action}\n`);
    console.log(`${product}'s native fingerprint is ${fingerprint}, so the phone gets: ${action}.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
