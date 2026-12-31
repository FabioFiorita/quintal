import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DesktopApp } from "./desktop-build.ts";

export const developerIdTeam = "9QH8M89WF9";

const appStoreConnectKey = ["ASC_KEY_ID", "ASC_ISSUER_ID", "ASC_PRIVATE_KEY_B64"] as const;

export type Env = Readonly<Record<string, string | undefined>>;

function notarizeProblem(product: string, env: Env, platform: NodeJS.Platform) {
  if (platform !== "darwin") {
    return "--notarize runs only on macOS: signing needs the Developer ID Application certificate in the keychain. The Mac app workflow does it; package without --notarize here.";
  }
  const missing = appStoreConnectKey.filter((name) => !env[name]);
  if (missing.length > 0) {
    return `--notarize needs the App Store Connect API key, and ${missing.join(", ")} is not set. Run \`secret appstore -- pnpm --filter @${product}/desktop package:production --notarize\`.`;
  }
  return undefined;
}

function decodePrivateKey(base64: string) {
  const key = Buffer.from(base64, "base64").toString("utf8");
  if (!key.includes("-----BEGIN PRIVATE KEY-----")) {
    throw new Error(
      "ASC_PRIVATE_KEY_B64 is not a base64-encoded App Store Connect .p8 key. Store the .p8 file's contents encoded with `base64`.",
    );
  }
  return key;
}

/**
 * What lets macOS open the server's web links in the app. macOS refuses to start an app that has it
 * without the App ID's provisioning profile, so one signed only for this machine goes without.
 */
export function withWebLinks(
  entitlements: string,
  { webLinksAppId, server }: Pick<DesktopApp, "webLinksAppId" | "server">,
) {
  return entitlements.replace(
    "<dict>",
    `<dict>
    <key>com.apple.application-identifier</key>
    <string>${developerIdTeam}.${webLinksAppId}</string>
    <key>com.apple.developer.team-identifier</key>
    <string>${developerIdTeam}</string>
    <key>com.apple.developer.associated-domains</key>
    <array>
      <string>applinks:${new URL(server).host}</string>
    </array>`,
  );
}

const notaryCredentialsPreferredOverApiKey = [
  "APPLE_ID",
  "APPLE_APP_SPECIFIC_PASSWORD",
  "APPLE_KEYCHAIN_PROFILE",
];

export function notarizedBuild(env: Env, keyPath: string) {
  const childEnv: Record<string, string | undefined> = {
    ...env,
    APPLE_API_KEY: keyPath,
    APPLE_API_KEY_ID: env.ASC_KEY_ID,
    APPLE_API_ISSUER: env.ASC_ISSUER_ID,
  };
  for (const name of notaryCredentialsPreferredOverApiKey) delete childEnv[name];
  return {
    args: [`--config.mac.identity=${developerIdTeam}`, "--config.forceCodeSigning=true"],
    env: childEnv,
  };
}

/** Runs a build with what electron-builder needs to sign and notarize, and removes the key after it. */
export async function withNotarization<Result>(
  product: string,
  build: (signing: { args: string[]; env: Env }) => Promise<Result>,
) {
  const problem = notarizeProblem(product, process.env, process.platform);
  if (problem) throw new Error(problem);
  const key = decodePrivateKey(process.env.ASC_PRIVATE_KEY_B64 ?? "");
  const directory = await mkdtemp(join(tmpdir(), `${product}-notarize-`));
  try {
    const keyPath = join(directory, `AuthKey_${process.env.ASC_KEY_ID}.p8`);
    await writeFile(keyPath, key, { mode: 0o600 });
    return await build(notarizedBuild(process.env, keyPath));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
