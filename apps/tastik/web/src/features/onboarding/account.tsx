import { SignInForm, SignUpForm, TwoStepCodeForm } from "@quintal/auth/web";
import type { AccountProps } from "@quintal/onboarding/web";
import { Button } from "@quintal/ui/web";
import { useSignIn, useSignUp, useVerifyTwoFactor, type TastikOnboarding } from "@tastik/client";
import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { useAccountPages } from "../sign-in/pages.tsx";
import { useSocialSignIn } from "../sign-in/social.ts";

export type OnboardingAccountMode = "signUp" | "signIn";

export function OnboardingAccount({
  mode,
  onModeChange,
  onStart,
  returnTo,
}: {
  mode: OnboardingAccountMode;
  onModeChange: (mode: OnboardingAccountMode) => void;
  onStart?: AccountProps<TastikOnboarding>["choose"];
  returnTo: string;
}) {
  const { t } = useLanguage();
  const pages = useAccountPages();
  const router = useRouter();
  const social = useSocialSignIn(returnTo);
  const signIn = useSignIn();
  const signUp = useSignUp();
  const verifyTwoFactor = useVerifyTwoFactor();
  const [askingForCode, setAskingForCode] = useState(false);
  const onSignedIn = () => void router.invalidate();
  const switchForm = (to: typeof mode) => {
    if (signIn.isError) signIn.reset();
    if (signUp.isError) signUp.reset();
    onModeChange(to);
  };
  const switchTo = (to: typeof mode, label: string) => (
    <Button
      type="button"
      variant="outline"
      size="lg"
      className="w-fit"
      onClick={() => switchForm(to)}
    >
      {label}
    </Button>
  );
  if (askingForCode) {
    return (
      <TwoStepCodeForm
        product={pages.product}
        verifyTwoFactor={verifyTwoFactor}
        onSignedIn={onSignedIn}
      />
    );
  }
  return (
    <div className="grid gap-4">
      {mode === "signIn" ? (
        <SignInForm
          pages={pages}
          signIn={signIn}
          social={social}
          onStart={onStart}
          onSignedIn={onSignedIn}
          onCodeNeeded={() => setAskingForCode(true)}
        />
      ) : (
        <SignUpForm
          product={pages.product}
          signUp={signUp}
          onSignedIn={onSignedIn}
          social={social}
          onStart={onStart}
        />
      )}
      {mode === "signIn"
        ? switchTo("signUp", t("signIn.toSignUp"))
        : switchTo("signIn", t("signUp.toSignIn"))}
    </div>
  );
}
