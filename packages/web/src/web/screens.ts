const signedOutScreens = ["onboarding", "sign_in", "forgot_password", "reset_password"] as const;
const accountScreens = [...signedOutScreens, "verify_email", "account", "not_found"] as const;

export type AccountScreen = (typeof accountScreens)[number];

export function webScreens<const Own extends string>(own: readonly Own[]) {
  return [...accountScreens, ...own] as const;
}

export function isSignedOutScreen(screen: string) {
  return signedOutScreens.some((candidate) => candidate === screen);
}
