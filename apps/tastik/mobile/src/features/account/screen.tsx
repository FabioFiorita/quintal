import { useDeleteAccount, useSession, useSignOut } from "@tastik/client";
import { useState } from "react";
import { Alert } from "react-native";
import { Button, FormScreen, Text, useLanguage } from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";

export function AccountScreen() {
  const { t } = useLanguage();
  const session = useSession();
  const signOut = useSignOut();
  const deleteAccount = useDeleteAccount();
  const [problem, setProblem] = useState<string>();
  const email = session.data?.account.email ?? "";

  function confirmSignOut() {
    Alert.alert(t("signOut.confirm", { email }), t("signOut.detail"), [
      { text: t("list.cancel"), style: "cancel" },
      { text: t("app.signOut"), style: "destructive", onPress: () => signOut.mutate() },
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
          deleteAccount.mutate(undefined, {
            onError: (error) => setProblem(problemMessage(t, error)),
          });
        },
      },
    ]);
  }

  const busy = signOut.isPending || deleteAccount.isPending;
  return (
    <FormScreen>
      <Text variant="quiet">{t("account.signedInAs", { email })}</Text>
      <Button kind="secondary" label={t("app.signOut")} onPress={confirmSignOut} disabled={busy} />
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
