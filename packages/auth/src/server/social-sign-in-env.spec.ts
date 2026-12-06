import { expect, test } from "vitest";
import { socialSignInFromEnv } from "./social-sign-in-env.ts";

const apple = {
  APPLE_CLIENT_ID: "com.example.web",
  APPLE_APP_BUNDLE_ID: "com.example",
  APPLE_TEAM_ID: "TEAM123456",
  APPLE_KEY_ID: "KEY1234567",
  APPLE_PRIVATE_KEY: "-----BEGIN PRIVATE KEY-----\\nkey\\n-----END PRIVATE KEY-----",
};
const google = {
  GOOGLE_CLIENT_ID: "web.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "secret",
  GOOGLE_IOS_CLIENT_ID: "ios.apps.googleusercontent.com",
};

test("offers each provider whose credentials the environment holds", () => {
  expect(socialSignInFromEnv({ ...apple, ...google })).toEqual({
    apple: {
      clientId: "com.example.web",
      appBundleIdentifier: "com.example",
      teamId: "TEAM123456",
      keyId: "KEY1234567",
      privateKey: apple.APPLE_PRIVATE_KEY,
    },
    google: {
      clientId: "web.apps.googleusercontent.com",
      clientSecret: "secret",
      iosClientId: "ios.apps.googleusercontent.com",
    },
  });
});

test("leaves out a provider until every credential it needs is set", () => {
  expect(socialSignInFromEnv({ ...apple, APPLE_PRIVATE_KEY: " ", ...google })).not.toHaveProperty(
    "apple",
  );
  expect(socialSignInFromEnv({ APPLE_TEAM_ID: "TEAM123456", GOOGLE_CLIENT_ID: "web" })).toEqual({});
});
