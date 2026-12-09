import { QueryClient, QueryClientProvider, useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach } from "vitest";
import type { AccountOperation } from "../../client/account.ts";
import { localAccount, type LocalAccountOptions } from "../../client/adapters/local.ts";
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
import type { SocialProvider } from "../../contracts/schemas.ts";
import {
  exampleAccount,
  exampleProduct,
  type ExampleLocale,
} from "../../testing/example-product.ts";
import { exampleUserAgents } from "../../testing/user-agents.ts";
import type { AccountPageName, AccountPages } from "../pages.ts";
import { ForgotPasswordScreen, ResetPasswordScreen } from "../password-reset.tsx";
import { SignInScreen } from "../sign-in.tsx";
import { SignUpForm } from "../sign-up.tsx";
import type { BrowserSignIn } from "../social.tsx";
import { VerifyEmailScreen } from "../verify-email.tsx";
import type { WebAccountScreenKey } from "../wording.ts";

export type ExamplePlace =
  | AccountPageName
  | "resetPassword"
  | "signedIn"
  | "verifyEmail"
  | "accountStep";

type LocalClient = ReturnType<typeof localAccount>["methods"];

const scope = { prefix: "example" };

const paths: Record<AccountPageName, string> = {
  signIn: "/sign-in",
  forgotPassword: "/forgot-password",
};

interface ExampleOptions {
  locale: ExampleLocale;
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
}

function ExampleAccountPages({
  client,
  start,
  options,
  recorded,
}: {
  client: LocalClient;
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
      product: exampleProduct<WebAccountScreenKey>(options.locale),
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
  const signIn = useMutation(signInMutationOptions(client, scope));
  const verifyTwoFactor = useMutation(verifyTwoFactorMutationOptions(client, scope));
  const signUp = useMutation(signUpMutationOptions(client, scope));
  const requestPasswordReset = useMutation(requestPasswordResetMutationOptions(client));
  const resetPassword = useMutation(resetPasswordMutationOptions(client));
  const session = useQuery({
    ...sessionQueryOptions(client, scope),
    enabled: place === "verifyEmail",
  });
  const resendVerification = useMutation(resendVerificationMutationOptions(client));
  const signOut = useMutation(signOutMutationOptions(client, scope));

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
        product={pages.product}
        signUp={signUp}
        onSignedIn={signedIn}
        social={social}
        onStart={(method) => recorded.started.push(method)}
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
    />
  );
}

type LocalAccount = ReturnType<typeof localAccount>;

interface ShowOptions
  extends
    Omit<LocalAccountOptions, "signedIn">,
    Partial<Omit<ExampleOptions, "token" | "userAgent">> {
  before?: (client: LocalClient) => Promise<void>;
  token?: string | ((account: LocalAccount) => string);
}

export function useAccountPagesTest() {
  const state = {} as { root: Root; container: HTMLDivElement };

  beforeEach(() => {
    state.container = document.createElement("div");
    document.body.append(state.container);
    state.root = createRoot(state.container);
  });

  afterEach(() => {
    state.root.unmount();
    state.container.remove();
  });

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
    const failures = new Map<AccountOperation, Error>();
    const account = localAccount(
      { ...options, userAgent, signedIn: true },
      exampleAccount,
      async (op) => {
        const failure = failures.get(op);
        failures.delete(op);
        if (failure) throw failure;
      },
    );
    await before?.(account.methods);
    if (start !== "verifyEmail") await account.methods.signOut();
    const recorded: Recorded = { places: [], opened: [], started: [] };
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    state.root.render(
      <QueryClientProvider client={queryClient}>
        <ExampleAccountPages
          client={account.methods}
          start={start}
          options={{
            locale,
            token: typeof token === "function" ? token(account) : token,
            ended,
            social,
            inBrowser,
            userAgent,
          }}
          recorded={recorded}
        />
      </QueryClientProvider>,
    );
    return {
      account,
      client: account.methods,
      ...recorded,
      failNext: (operation: AccountOperation, error: Error) => failures.set(operation, error),
    };
  }

  return { show };
}
