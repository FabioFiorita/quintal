import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { AccountClient } from "../../client/account.ts";
import {
  requestPasswordResetMutationOptions,
  resendVerificationMutationOptions,
  sessionQueryOptions,
  signOutMutationOptions,
  resetPasswordMutationOptions,
  signInMutationOptions,
  signUpMutationOptions,
  socialSignInLinkMutationOptions,
  verifyTwoFactorMutationOptions,
} from "../../client/index.ts";
import type { SignInFailed, SocialProvider } from "../../contracts/schemas.ts";
import type { SandboxPerson } from "../../sandbox/client.ts";
import type { ExampleLocale } from "../../testing/example-product.ts";
import {
  exampleSandbox,
  type ExampleSandbox,
  type PrepareExample,
} from "../../testing/example-sandbox.ts";
import { exampleUserAgents } from "../../testing/user-agents.ts";
import type { AccountPageName, AccountPages } from "../pages.ts";
import { ForgotPasswordScreen, ResetPasswordScreen } from "../password-reset.tsx";
import { SignInScreen } from "../sign-in.tsx";
import { SignUpForm } from "../sign-up.tsx";
import type { BrowserSignIn } from "../../contracts/desktop-sign-in.ts";
import { VerifyEmailScreen } from "../verify-email.tsx";
import { useTestRoot } from "./root.tsx";

export type ExamplePlace =
  | AccountPageName
  | "resetPassword"
  | "signedIn"
  | "verifyEmail"
  | "accountStep";

const prefix = "example";

const paths: Record<AccountPageName, string> = {
  signIn: "/sign-in",
  forgotPassword: "/forgot-password",
};

interface ExampleOptions {
  token?: string;
  ended?: boolean;
  social?: readonly SocialProvider[];
  inBrowser?: BrowserSignIn;
  userAgent?: string;
}

interface Recorded {
  places: ExamplePlace[];
  opened: string[];
  started: string[];
  failed: SignInFailed[];
}

function ExampleAccountPages({
  client,
  start,
  options,
  recorded,
}: {
  client: AccountClient;
  start: ExamplePlace;
  options: ExampleOptions;
  recorded: Recorded;
}) {
  const [place, setPlace] = useState(start);
  const [pages] = useState((): AccountPages => {
    const go = (next: AccountPageName) => {
      recorded.places.push(next);
      setPlace(next);
    };
    return {
      Page: ({ title, children }) => (
        <main>
          <h1>{title}</h1>
          {children}
        </main>
      ),
      Link: ({ to, className, children }) => (
        <a
          href={paths[to]}
          className={className}
          onClick={(event) => {
            event.preventDefault();
            go(to);
          }}
        >
          {children}
        </a>
      ),
    };
  });
  const signedIn = () => {
    recorded.places.push("signedIn");
    setPlace("signedIn");
  };
  const onFailed = (failure: SignInFailed) => void recorded.failed.push(failure);
  const link = useMutation(socialSignInLinkMutationOptions(client));
  const open = (url: string) => void recorded.opened.push(url);
  const social =
    options.social &&
    (options.inBrowser
      ? {
          providers: options.social,
          returnTo: "/after-sign-in",
          inBrowser: options.inBrowser,
          open,
        }
      : { providers: options.social, returnTo: "/after-sign-in", link, open });
  const signIn = useMutation(signInMutationOptions(client, prefix));
  const verifyTwoFactor = useMutation(verifyTwoFactorMutationOptions(client, prefix));
  const signUp = useMutation(signUpMutationOptions(client, prefix));
  const requestPasswordReset = useMutation(requestPasswordResetMutationOptions(client));
  const resetPassword = useMutation(resetPasswordMutationOptions(client));
  const session = useQuery({
    ...sessionQueryOptions(client, prefix),
    enabled: place === "verifyEmail",
  });
  const resendVerification = useMutation(resendVerificationMutationOptions(client));
  const signOut = useMutation(signOutMutationOptions(client, prefix));

  if (place === "signedIn") return <p>Signed in</p>;
  if (place === "verifyEmail") {
    if (session.data?.account.emailVerified) return <p>Signed in</p>;
    return (
      <VerifyEmailScreen
        pages={pages}
        session={session}
        resendVerification={resendVerification}
        signOut={signOut}
        onSignedOut={() => {
          recorded.places.push("signIn");
          setPlace("signIn");
        }}
      />
    );
  }
  if (place === "accountStep") {
    return (
      <SignUpForm
        signUp={signUp}
        onSignedIn={signedIn}
        social={social}
        onStart={(method) => recorded.started.push(method)}
        onFailed={onFailed}
      />
    );
  }
  if (place === "forgotPassword") {
    return <ForgotPasswordScreen pages={pages} requestPasswordReset={requestPasswordReset} />;
  }
  if (place === "resetPassword") {
    return (
      <ResetPasswordScreen
        pages={pages}
        token={options.token}
        resetPassword={resetPassword}
        appLink="example://"
        userAgent={options.userAgent ?? exampleUserAgents.linux}
      />
    );
  }
  return (
    <SignInScreen
      pages={pages}
      signIn={signIn}
      verifyTwoFactor={verifyTwoFactor}
      onSignedIn={signedIn}
      ended={options.ended}
      social={social}
      onFailed={onFailed}
    />
  );
}

interface ShowOptions extends SandboxPerson, Partial<Omit<ExampleOptions, "token" | "userAgent">> {
  locale?: ExampleLocale;
  before?: PrepareExample;
  token?: (account: ExampleSandbox) => Promise<string>;
}

export function useAccountPagesTest() {
  const render = useTestRoot();

  async function show(
    start: ExamplePlace,
    {
      before,
      locale = "en",
      token,
      ended,
      social,
      inBrowser,
      userAgent,
      ...options
    }: ShowOptions = {},
  ) {
    const account = await exampleSandbox({ ...options, userAgent, host: location.origin });
    const { client } = account;
    await before?.(client, account);
    if (start !== "verifyEmail") await client.signOut();
    const emailedToken = await token?.(account);
    const recorded: Recorded = { places: [], opened: [], started: [], failed: [] };
    render(
      <ExampleAccountPages
        client={client}
        start={start}
        options={{ token: emailedToken, ended, social, inBrowser, userAgent }}
        recorded={recorded}
      />,
      locale,
    );
    return { account, client, ...recorded };
  }

  return { show };
}
