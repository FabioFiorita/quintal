import type { SocialProvider } from "./schemas.ts";

export const desktopSignInPaths = {
  start: "/api/auth/desktop-sign-in/start",
  finish: "/api/auth/desktop-sign-in/finish",
  token: "/api/auth/desktop-sign-in/token",
} as const;

export type BrowserSignInOutcome = "signed_in" | "failed" | "cancelled";

export interface BrowserSignIn {
  start: (provider: SocialProvider) => Promise<BrowserSignInOutcome>;
  cancel: () => void;
}
