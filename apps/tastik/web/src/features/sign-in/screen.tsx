import { SignInScreen as SharedSignInScreen } from "@quintal/auth/web";
import { useSignIn, useVerifyTwoFactor } from "@tastik/client";
import { getRouteApi, useRouter } from "@tanstack/react-router";
import { useAccountPages } from "./pages.tsx";
import { useSocialSignIn } from "./social.ts";

const route = getRouteApi("/sign-in");

export function SignInScreen() {
  const { next, ended } = route.useSearch();
  const router = useRouter();
  return (
    <SharedSignInScreen
      pages={useAccountPages()}
      signIn={useSignIn()}
      verifyTwoFactor={useVerifyTwoFactor()}
      onSignedIn={() => void router.navigate({ href: next ?? "/", replace: true })}
      ended={ended}
      social={useSocialSignIn(next)}
    />
  );
}
