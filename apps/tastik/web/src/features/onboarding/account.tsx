import { tastik } from "@tastik/client";
import { webOnboarding } from "@quintal/web";
import { accountPages } from "../sign-in/pages.tsx";
import { useSocialSignIn } from "../sign-in/social.ts";

export const { AccountForms, Onboarding } = webOnboarding({
  account: tastik,
  pages: accountPages,
  useSocialSignIn,
});
