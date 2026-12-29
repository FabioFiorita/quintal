import {
  accountFailureWord,
  useRequestPasswordReset,
  useSignIn,
  useSignUp,
  useVerifyTwoFactor,
} from "@porcelain/client/account";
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
import { Frame } from "./frame.tsx";

const route = getRouteApi("/signedOut");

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

function usePages(): AccountPages {
  const { t } = useLanguage();
  return {
    product: {
      translate: (key, values) => t(key, values),
      problem: (error) => t(accountFailureWord(error)),
    },
    Page: Frame,
    Link: AccountLink,
  };
}

function useGoOn() {
  const { next } = route.useSearch();
  const router = useRouter();
  return () => void router.navigate({ href: next ?? "/", replace: true });
}

export function SignInPage() {
  const { t } = useLanguage();
  const { next, ended } = route.useSearch();
  const pages = usePages();
  return (
    <SignInScreen
      pages={{
        ...pages,
        Page: ({ title, children }) => (
          <Frame title={title}>
            {children}
            <Button render={<Link to="/sign-up" search={{ next }} />} className="self-start">
              {t("signIn.toSignUp")}
            </Button>
          </Frame>
        ),
      }}
      signIn={useSignIn()}
      verifyTwoFactor={useVerifyTwoFactor()}
      onSignedIn={useGoOn()}
      ended={ended}
    />
  );
}

export function SignUpPage() {
  const { t } = useLanguage();
  const { next } = route.useSearch();
  const { product } = usePages();
  const signUp = useSignUp();
  const goOn = useGoOn();
  return (
    <Frame title={t("signUp.title")} body={t("account.lead")}>
      <Card>
        <CardContent>
          <SignUpForm product={product} signUp={signUp} onSignedIn={goOn} />
        </CardContent>
      </Card>
      <Button render={<Link to="/sign-in" search={{ next }} />} className="self-start">
        {t("signUp.toSignIn")}
      </Button>
    </Frame>
  );
}

export const ForgotPasswordPage = () => (
  <ForgotPasswordScreen pages={usePages()} requestPasswordReset={useRequestPasswordReset()} />
);
