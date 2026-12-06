export const signedOutScreens = [
  "sign_in",
  "sign_up",
  "forgot_password",
  "reset_password",
] as const;

export const screens = [
  ...signedOutScreens,
  "verify_email",
  "onboarding",
  "paywall",
  "lists",
  "list",
  "account",
  "connect",
  "not_found",
] as const;
export type Screen = (typeof screens)[number];

export function isSignedOutScreen(screen: Screen | "unknown") {
  return signedOutScreens.some((candidate) => candidate === screen);
}
