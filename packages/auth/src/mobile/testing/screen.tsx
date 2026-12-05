import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { QueryClient, QueryClientProvider, useMutation, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { localAccount, type LocalAccountOptions } from "../../client/adapters/local.ts";
import {
  confirmTwoFactorMutationOptions,
  deleteAccountMutationOptions,
  requestPasswordResetMutationOptions,
  resendVerificationMutationOptions,
  sessionQueryOptions,
  setUpTwoFactorMutationOptions,
  signInMutationOptions,
  signInWithIdTokenMutationOptions,
  signOutEverywhereMutationOptions,
  signOutMutationOptions,
  signUpMutationOptions,
  turnOffTwoFactorMutationOptions,
  verifyTwoFactorMutationOptions,
} from "../../client/index.ts";
import { AccountScreen, type AccountScreenProps } from "../account.tsx";
import { SignInScreen, type SignInScreenProps, type SocialSignIn } from "../sign-in.tsx";
import {
  exampleAccount,
  exampleProduct,
  type ExampleLocale,
} from "../../testing/example-product.ts";
import type { AccountScreenKey } from "../wording.ts";

const scope = { prefix: "example" };

type LocalClient = ReturnType<typeof localAccount>["methods"];

type SocialProviders = Omit<SocialSignIn, "signIn">;

function ExampleSignIn({
  client,
  locale,
  onSignedIn,
  brand,
  social,
}: {
  client: LocalClient;
  locale: ExampleLocale;
  onSignedIn: () => void;
  brand?: SignInScreenProps["brand"];
  social?: SocialProviders;
}) {
  const socialSignIn = useMutation(signInWithIdTokenMutationOptions(client, scope));
  return (
    <SignInScreen
      product={exampleProduct<AccountScreenKey>(locale)}
      signIn={useMutation(signInMutationOptions(client, scope))}
      signUp={useMutation(signUpMutationOptions(client, scope))}
      requestPasswordReset={useMutation(requestPasswordResetMutationOptions(client))}
      verifyTwoFactor={useMutation(verifyTwoFactorMutationOptions(client, scope))}
      onSignedIn={onSignedIn}
      brand={brand}
      social={social && { ...social, signIn: socialSignIn }}
    />
  );
}

function ExampleAccount({
  client,
  locale,
  ...slots
}: { client: LocalClient; locale: ExampleLocale } & Pick<
  AccountScreenProps,
  "section" | "deleteNotice" | "deleteAlternative"
>) {
  return (
    <AccountScreen
      product={exampleProduct<AccountScreenKey>(locale)}
      session={useQuery(sessionQueryOptions(client, scope)).data}
      resendVerification={useMutation(resendVerificationMutationOptions(client))}
      signOut={useMutation(signOutMutationOptions(client, scope))}
      signOutEverywhere={useMutation(signOutEverywhereMutationOptions(client, scope))}
      deleteAccount={useMutation(deleteAccountMutationOptions(client, scope))}
      setUpTwoFactor={useMutation(setUpTwoFactorMutationOptions(client))}
      confirmTwoFactor={useMutation(confirmTwoFactorMutationOptions(client, scope))}
      turnOffTwoFactor={useMutation(turnOffTwoFactorMutationOptions(client, scope))}
      {...slots}
    />
  );
}

interface ShowOptions extends Omit<LocalAccountOptions, "signedIn"> {
  locale?: ExampleLocale;
  before?: (client: LocalClient) => Promise<void>;
}

export function useAccountTestScreen() {
  const { render } = useScreenRoot();

  async function start({ locale, before, ...options }: ShowOptions, signedOut: boolean) {
    const account = localAccount({ ...options, signedIn: true }, exampleAccount, async () => {});
    await before?.(account.methods);
    if (signedOut) await account.methods.signOut();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const show = (screen: ReactNode) =>
      render(<QueryClientProvider client={queryClient}>{screen}</QueryClientProvider>);
    return { account, client: account.methods, locale: locale ?? "en", show };
  }

  async function showSignIn(
    options: ShowOptions & { brand?: SignInScreenProps["brand"]; social?: SocialProviders } = {},
  ) {
    const { brand, social, ...rest } = options;
    const { client, locale, show } = await start(rest, true);
    const signedIn: string[] = [];
    show(
      <ExampleSignIn
        client={client}
        locale={locale}
        onSignedIn={() => signedIn.push("signed_in")}
        brand={brand}
        social={social}
      />,
    );
    return { client, signedIn };
  }

  async function showAccount(
    options: ShowOptions &
      Pick<AccountScreenProps, "section" | "deleteNotice" | "deleteAlternative"> = {},
  ) {
    const { section, deleteNotice, deleteAlternative, ...rest } = options;
    const { account, client, locale, show } = await start(rest, false);
    show(
      <ExampleAccount
        client={client}
        locale={locale}
        section={section}
        deleteNotice={deleteNotice}
        deleteAlternative={deleteAlternative}
      />,
    );
    return { account, client };
  }

  return { showSignIn, showAccount };
}
