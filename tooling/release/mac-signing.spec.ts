import { expect, test } from "vitest";
import { developerIdTeam, notarizedBuild } from "./mac-signing.ts";

const ascKey = {
  ASC_KEY_ID: "ABC123DEFG",
  ASC_ISSUER_ID: "00000000-0000-0000-0000-000000000000",
  ASC_PRIVATE_KEY_B64: Buffer.from(
    "-----BEGIN PRIVATE KEY-----\nnot-a-real-key\n-----END PRIVATE KEY-----\n",
  ).toString("base64"),
};

test("signs with the Developer ID, fails instead of shipping unsigned, and notarizes with the API key", () => {
  const build = notarizedBuild(
    { ...ascKey, APPLE_ID: "someone@example.com", APPLE_APP_SPECIFIC_PASSWORD: "x" },
    "/keys/AuthKey.p8",
  );
  expect(build.args).toEqual([
    `--config.mac.identity=${developerIdTeam}`,
    "--config.forceCodeSigning=true",
  ]);
  expect(build.env).toMatchObject({
    APPLE_API_KEY: "/keys/AuthKey.p8",
    APPLE_API_KEY_ID: ascKey.ASC_KEY_ID,
    APPLE_API_ISSUER: ascKey.ASC_ISSUER_ID,
  });
  expect(build.env).not.toHaveProperty("APPLE_ID");
  expect(build.env).not.toHaveProperty("APPLE_APP_SPECIFIC_PASSWORD");
});
