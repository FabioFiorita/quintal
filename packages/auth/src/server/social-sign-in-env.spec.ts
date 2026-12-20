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

test("leaves out a provider until every credential it needs is set", () => {
  expect(socialSignInFromEnv({ ...apple, APPLE_PRIVATE_KEY: " ", ...google })).not.toHaveProperty(
    "apple",
  );
  expect(socialSignInFromEnv({ APPLE_TEAM_ID: "TEAM123456", GOOGLE_CLIENT_ID: "web" })).toEqual({});
});
