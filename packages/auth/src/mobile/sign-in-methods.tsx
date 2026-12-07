import { ActionRow, InfoRow, Rows, Text } from "@quintal/ui/mobile";
import { useState } from "react";
import { Alert } from "react-native";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import {
  isAppleRelayEmail,
  socialProviders,
  type IdTokenSignIn,
  type RequestPasswordReset,
  type SignInMethod,
  type SocialProvider,
} from "../contracts/schemas.ts";
import type { NativeSignIn } from "../native-sign-in/native-sign-in.ts";
import type { AccountScreenProduct } from "./wording.ts";

export interface AccountSignInMethods {
  /** The ways the account signs in now; undefined while they load. */
  methods: readonly SignInMethod[] | undefined;
  /** The sheets this phone offers, which add Apple or Google. */
  nativeSignIn: NativeSignIn;
  add: AccountMutation<IdTokenSignIn, SignInMethod[]>;
  /** The password reset email, whose link sets a password on an account that has none. */
  addPassword: AccountMutation<RequestPasswordReset>;
}

const names = {
  apple: "signInMethods.apple",
  google: "signInMethods.google",
} as const satisfies Record<SocialProvider, string>;

const addLabels = {
  apple: "signInMethods.addApple",
  google: "signInMethods.addGoogle",
} as const satisfies Record<SocialProvider, string>;

const inUse = {
  apple: "signInMethods.inUseApple",
  google: "signInMethods.inUseGoogle",
} as const satisfies Record<SocialProvider, string>;

export function SignInMethodsRows({
  product,
  email,
  signInMethods: { methods, nativeSignIn, add, addPassword },
}: {
  product: AccountScreenProduct;
  email: string;
  signInMethods: AccountSignInMethods;
}) {
  const t = wordsFor(product);
  const [problem, setProblem] = useState<string>();
  const [asking, setAsking] = useState(false);
  if (methods === undefined) return null;
  const busy = asking || add.isPending || addPassword.isPending;

  async function addProvider(provider: SocialProvider) {
    if (busy) return;
    setProblem(undefined);
    setAsking(true);
    const credential = await nativeSignIn
      .credential(provider)
      .catch((error: unknown) => {
        setProblem(product.failure(error).message);
        return null;
      })
      .finally(() => setAsking(false));
    if (!credential) return;
    add.mutate(
      { provider, ...credential },
      {
        onError: (error) => {
          const failure = product.failure(error);
          setProblem(
            failure.code === "sign_in_method_in_use" ? t(inUse[provider]) : failure.message,
          );
        },
      },
    );
  }

  function confirmPassword() {
    Alert.alert(t("signInMethods.passwordConfirm"), t("signInMethods.passwordDetail", { email }), [
      { text: t("account.cancel"), style: "cancel" },
      {
        text: t("signInMethods.passwordSend"),
        onPress: () => {
          setProblem(undefined);
          addPassword.mutate(
            { email },
            { onError: (error) => setProblem(product.failure(error).message) },
          );
        },
      },
    ]);
  }

  // Until the owner decides how a Hide My Email account would learn its address, it gets no
  // password row: signing in with a password needs an email the person knows.
  const offersPassword = !isAppleRelayEmail(email);
  return (
    <>
      <Rows title={t("signInMethods.title")}>
        {socialProviders.map((provider) => {
          if (methods.includes(provider)) {
            return (
              <InfoRow key={provider} label={t(names[provider])} value={t("signInMethods.added")} />
            );
          }
          if (!nativeSignIn.providers.includes(provider)) return null;
          return (
            <ActionRow
              key={provider}
              label={t(addLabels[provider])}
              onPress={() => void addProvider(provider)}
              disabled={busy}
            />
          );
        })}
        {methods.includes("password") ? (
          <InfoRow label={t("signInMethods.password")} value={t("signInMethods.passwordAdded")} />
        ) : !offersPassword ? null : addPassword.isSuccess ? (
          <InfoRow
            label={t("signInMethods.password")}
            detail={t("signInMethods.passwordSent", { email })}
          />
        ) : (
          <ActionRow
            label={t("signInMethods.addPassword")}
            onPress={confirmPassword}
            disabled={busy}
          />
        )}
      </Rows>
      {problem ? <Text variant="error">{problem}</Text> : null}
    </>
  );
}
