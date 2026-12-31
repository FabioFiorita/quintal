import { porcelain } from "@porcelain/client";
import {
  ForgotPasswordScreen,
  SignInScreen,
  SignUpForm,
  type AccountPageLinkProps,
  type AccountPages,
} from "@quintal/auth/web";
import { Card, CardContent } from "@quintal/ui/shadcn/card";
import { getRouteApi, Link, useRouter } from "@tanstack/react-router";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Frame } from "@/features/frame.tsx";

const route = getRouteApi("/_signedOut");

const AccountLink = ({ to, className, children }: AccountPageLinkProps) => {
  const { next } = route.useSearch();
  return (
    <Link
      to={to === "signIn" ? "/sign-in" : "/forgot-password"}
      search={{ next }}
      className={className}
    >
      {children}
    </Link>
  );
};

const accountPages: AccountPages = { Page: Frame, Link: AccountLink };

function useGoOn() {
  const { next } = route.useSearch();
  const router = useRouter();
  return () => void router.navigate({ href: next ?? "/", replace: true });
}

export function SignInPage() {
  const { t } = useLanguage();
  const { next, ended } = route.useSearch();
  return (
    <SignInScreen
      ended={ended}
      pages={{
        ...accountPages,
        Page: ({ title, children }) => (
          <Frame title={title}>
            {children}
            <Button render={<Link to="/sign-up" search={{ next }} />} className="self-start">
              {t("signIn.toSignUp")}
            </Button>
          </Frame>
        ),
      }}
      signIn={porcelain.useSignIn()}
      verifyTwoFactor={porcelain.useVerifyTwoFactor()}
      onSignedIn={useGoOn()}
    />
  );
}

export function SignUpPage() {
  const { t } = useLanguage();
  const { next } = route.useSearch();
  const signUp = porcelain.useSignUp();
  const goOn = useGoOn();
  return (
    <Frame title={t("signUp.title")} body={t("account.lead")}>
      <Card>
        <CardContent>
          <SignUpForm signUp={signUp} onSignedIn={goOn} />
        </CardContent>
      </Card>
      <Button render={<Link to="/sign-in" search={{ next }} />} className="self-start">
        {t("signUp.toSignIn")}
      </Button>
    </Frame>
  );
}

export const ForgotPasswordPage = () => (
  <ForgotPasswordScreen
    pages={accountPages}
    requestPasswordReset={porcelain.useRequestPasswordReset()}
  />
);
