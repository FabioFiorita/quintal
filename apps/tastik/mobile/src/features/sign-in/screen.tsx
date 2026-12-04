import { SignInScreen as SharedSignInScreen } from "@quintal/auth/mobile";
import { useRequestPasswordReset, useSignIn, useSignUp, useVerifyTwoFactor } from "@tastik/client";
import { useIntegrations } from "../../integrations/provider.tsx";
import { useAccountScreenProduct } from "../account/product.ts";

export function SignInScreen() {
  const { analytics } = useIntegrations();
  return (
    <SharedSignInScreen
      product={useAccountScreenProduct()}
      signIn={useSignIn()}
      signUp={useSignUp()}
      requestPasswordReset={useRequestPasswordReset()}
      verifyTwoFactor={useVerifyTwoFactor()}
      onSignedIn={() => analytics.signedIn()}
    />
  );
}
