import {
  useDeleteAccount,
  useResendVerification,
  useSession,
  useSignOut,
  useSignOutEverywhere,
} from "@tastik/client";
import { useState } from "react";
import { Alert } from "react-native";
import { Button, FormScreen, Text, useLanguage } from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";
import { TwoStepSignIn } from "./two-step.tsx";

export function AccountScreen() {
  const { t } = useLanguage();
  const session = useSession();
  const signOut = useSignOut();
  const signOutEverywhere = useSignOutEverywhere();
  const deleteAccount = useDeleteAccount();
  const resend = useResendVerification();
  const [problem, setProblem] = useState<string>();
  const email = session.data?.account.email ?? "";
  const verified = session.data?.account.emailVerified ?? false;
  const onError = (error: unknown) => setProblem(problemMessage(t, error));

  function confirmSignOut() {
    Alert.alert(t("signOut.confirm", { email }), t("signOut.detail"), [
      { text: t("list.cancel"), style: "cancel" },
      { text: t("app.signOut"), style: "destructive", onPress: () => signOut.mutate() },
    ]);
  }

  function confirmSignOutEverywhere() {
    Alert.alert(t("signOutEverywhere.confirm"), t("signOutEverywhere.detail", { email }), [
      { text: t("list.cancel"), style: "cancel" },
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
    Alert.alert(t("deleteAccount.confirm"), t("deleteAccount.detail", { email }), [
      { text: t("list.cancel"), style: "cancel" },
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
      <Text variant="quiet">{t("account.signedInAs", { email })}</Text>
      <Text variant="quiet">{verified ? t("account.verified") : t("account.unverified")}</Text>
      {verified ? null : (
        <Button
          kind="secondary"
          label={t("account.resend")}
          onPress={() => {
            setProblem(undefined);
            resend.mutate(undefined, { onError });
          }}
          disabled={resend.isPending || resend.isSuccess}
        />
      )}
      {resend.isSuccess ? <Text>{t("account.resent")}</Text> : null}
      <Text variant="heading">{t("twoStep.title")}</Text>
      <TwoStepSignIn />
      <Button kind="secondary" label={t("app.signOut")} onPress={confirmSignOut} disabled={busy} />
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
    </FormScreen>
  );
}
