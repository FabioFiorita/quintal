import { appendFileSync } from "node:fs";
import { readEasJson } from "./eas-profile.ts";
import { supportedBuilds, type PhoneBuild } from "./app-tags.ts";
import { nativeFingerprint } from "./ota.ts";
import { phonePlatform, products } from "./products.ts";
import { storeVersionProblems } from "./store-version.ts";

export function phoneAction(
  requested: string,
  fingerprint: string,
  builds: readonly PhoneBuild[],
): "update" | "build" {
  if (requested === "build") return "build";
  return builds.some((build) => build.fingerprint === fingerprint) ? "update" : "build";
}

if (import.meta.main) {
  try {
    const { PRODUCT, PLATFORM, PHONE = "auto", GITHUB_OUTPUT } = process.env;
    const product = products.find((name) => name === PRODUCT);
    if (!product) throw new Error(`Set PRODUCT to ${products.join(" or ")}.`);
    const platform = phonePlatform(product, PLATFORM);
    const mobile = new URL(`../../apps/${product}/mobile/`, import.meta.url);
    const { env } = readEasJson(mobile).build.production ?? {};
    const fingerprint = nativeFingerprint(platform, mobile, {
      ...process.env,
      ...env,
      NODE_ENV: "production",
    });
    const action = phoneAction(PHONE, fingerprint, supportedBuilds(product, platform));
    const problems = action === "build" && platform === "ios" ? storeVersionProblems(product) : [];
    if (problems.length)
      throw new Error(
        [...problems, "To release only the server and site, choose none for the phone."].join("\n"),
      );
    if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `action=${action}\n`);
    console.log(
      `${product}'s ${platform} fingerprint is ${fingerprint}, so the phone gets: ${action}.`,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
