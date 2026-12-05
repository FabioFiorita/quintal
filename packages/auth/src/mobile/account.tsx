import { Button, FormScreen, Text } from "@quintal/ui/mobile";
import { useState, type ReactNode } from "react";
import { Alert, View } from "react-native";
import type {
  PasswordCheck,
  Session,
  TwoFactorCode,
  TwoFactorSetup,
} from "../contracts/schemas.ts";
import { TwoStepSignIn } from "./two-step.tsx";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import type { AccountScreenProduct } from "./wording.ts";

export interface AccountScreenProps {
  product: AccountScreenProduct;
  session: Session | null | undefined;
  resendVerification: AccountMutation<void>;
  signOut: AccountMutation<void>;
  signOutEverywhere: AccountMutation<void>;
  deleteAccount: AccountMutation<void>;
  setUpTwoFactor: AccountMutation<PasswordCheck, TwoFactorSetup>;
  confirmTwoFactor: AccountMutation<TwoFactorCode, Session>;
  turnOffTwoFactor: AccountMutation<PasswordCheck>;
  section?: ReactNode;
  footer?: ReactNode;
  deleteNotice?: string | null;
  deleteAlternative?: { label: string; onPress: () => void };
}

export function AccountScreen({
  product,
  session,
  resendVerification,
  signOut,
  signOutEverywhere,
  deleteAccount,
  setUpTwoFactor,
  confirmTwoFactor,
  turnOffTwoFactor,
  section,
  footer,
  deleteNotice,
  deleteAlternative,
}: AccountScreenProps) {
  const t = wordsFor(product);
  const [problem, setProblem] = useState<string>();
  const email = session?.account.email ?? "";
  const verified = session?.account.emailVerified ?? false;
  const onError = (error: unknown) => setProblem(product.failure(error).message);

  function confirmSignOut() {
    Alert.alert(t("signOut.confirm", { email }), t("signOut.detail"), [
      { text: t("account.cancel"), style: "cancel" },
      { text: t("account.signOut"), style: "destructive", onPress: () => signOut.mutate() },
    ]);
  }

  function confirmSignOutEverywhere() {
    Alert.alert(t("signOutEverywhere.confirm"), t("signOutEverywhere.detail", { email }), [
      { text: t("account.cancel"), style: "cancel" },
      {
        text: t("signOutEverywhere.action"),
        style: "destructive",
        onPress: () => {
          setProblem(undefined);
          signOutEverywhere.mutate(undefined, { onError });
        },
      },
    ]);
  }

  function confirmDelete() {
    const detail = t("deleteAccount.detail", { email });
    Alert.alert(t("deleteAccount.confirm"), [detail, deleteNotice].filter(Boolean).join("\n\n"), [
      { text: t("account.cancel"), style: "cancel" },
      ...(deleteAlternative
        ? [{ text: deleteAlternative.label, onPress: deleteAlternative.onPress }]
        : []),
      {
        text: t("deleteAccount.action"),
        style: "destructive",
        onPress: () => {
          setProblem(undefined);
          deleteAccount.mutate(undefined, { onError });
        },
      },
    ]);
  }

  const busy = signOut.isPending || signOutEverywhere.isPending || deleteAccount.isPending;
  return (
    <FormScreen>
      <View>
        <Text variant="quiet">{t("account.signedInAs")}</Text>
        <Text selectable>{email}</Text>
      </View>
      <Text variant="quiet">{verified ? t("account.verified") : t("account.unverified")}</Text>
      {verified ? null : (
        <Button
          kind="secondary"
          label={t("account.resend")}
          onPress={() => {
            setProblem(undefined);
            resendVerification.mutate(undefined, { onError });
          }}
          disabled={resendVerification.isPending || resendVerification.isSuccess}
        />
      )}
      {resendVerification.isSuccess ? <Text>{t("account.resent")}</Text> : null}
      <Text variant="heading">{t("twoStep.title")}</Text>
      <TwoStepSignIn
        product={product}
        enabled={session?.account.twoFactorEnabled ?? false}
        setUp={setUpTwoFactor}
        confirm={confirmTwoFactor}
        turnOff={turnOffTwoFactor}
      />
      {section}
      <Button
        kind="secondary"
        label={t("account.signOut")}
        onPress={confirmSignOut}
        disabled={busy}
      />
      <Button
        kind="secondary"
        label={t("signOutEverywhere.action")}
        onPress={confirmSignOutEverywhere}
        disabled={busy}
      />
      <Button
        kind="danger"
        label={t("deleteAccount.action")}
        onPress={confirmDelete}
        disabled={busy}
      />
      {problem ? <Text variant="error">{problem}</Text> : null}
      {footer}
    </FormScreen>
  );
}
