import { SignUpScreen as SharedSignUpScreen } from "@quintal/auth/web";
import { useSignUp } from "@tastik/client";
import { getRouteApi, useRouter } from "@tanstack/react-router";
import { useAccountPages } from "../sign-in/pages.tsx";
import { useSocialSignIn } from "../sign-in/social.ts";

const route = getRouteApi("/sign-up");

export function SignUpScreen() {
  const { next } = route.useSearch();
  const router = useRouter();
  return (
    <SharedSignUpScreen
      pages={useAccountPages()}
      signUp={useSignUp()}
      onSignedIn={() => void router.navigate({ href: next ?? "/", replace: true })}
      social={useSocialSignIn(next)}
    />
  );
}
