import { Button, FormScreen, Text } from "@quintal/ui/mobile";
import { useState } from "react";
import { Alert, View } from "react-native";
import type { AccountMutation } from "../client/screen-product.ts";
import type { Session } from "../contracts/schemas.ts";
import { useAccountLanguage } from "./language.ts";

export interface DeleteChoices {
  deleteNotice?: string | null;
  deleteAlternative?: { label: string; onPress: () => void };
}

export interface AccountExitOptions extends DeleteChoices {
  session: Session | null | undefined;
  signOut: AccountMutation<void>;
  signOutDetail?: (() => string) | undefined;
  deleteAccount: AccountMutation<void>;
}

export function useAccountExit({
  session,
  signOut,
  signOutDetail,
  deleteAccount,
  deleteNotice,
  deleteAlternative,
}: AccountExitOptions) {
  const email = session?.account.email ?? "";
  const { t, problemText } = useAccountLanguage();
  const [problem, setProblem] = useState<string>();
  const [deleting, setDeleting] = useState(false);
  const onError = (error: unknown) => setProblem(problemText(error));

  function confirmSignOut() {
    Alert.alert(t("signOut.confirm", { email }), signOutDetail?.() ?? t("signOut.detail"), [
      { text: t("account.cancel"), style: "cancel" },
      { text: t("account.signOut"), style: "destructive", onPress: () => signOut.mutate() },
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
          setDeleting(true);
        },
      },
    ]);
  }

  const finalStep = deleting ? (
    <FormScreen>
      <View className="gap-3">
        <Text variant="heading">{t("deleteAccount.finalTitle")}</Text>
        <Text>{t("deleteAccount.finalDetail", { email })}</Text>
      </View>
      <View className="gap-3">
        <Button label={t("deleteAccount.keep")} onPress={() => setDeleting(false)} />
        <Button
          kind="danger"
          label={t("deleteAccount.finalAction")}
          loading={deleteAccount.isPending}
          onPress={() => {
            setProblem(undefined);
            deleteAccount.mutate(undefined, { onError, onSuccess: () => setDeleting(false) });
          }}
        />
      </View>
      {problem ? <Text variant="error">{problem}</Text> : null}
    </FormScreen>
  ) : null;

  return {
    confirmSignOut,
    confirmDelete,
    finalStep,
    problem,
    clearProblem: () => setProblem(undefined),
    onError,
  };
}

export type AccountExit = ReturnType<typeof useAccountExit>;

export function AccountExitActions({ exit }: { exit: AccountExit }) {
  const { t } = useAccountLanguage();
  return (
    <View className="gap-3">
      <Button kind="secondary" label={t("account.signOut")} onPress={exit.confirmSignOut} />
      <Button kind="danger" label={t("deleteAccount.action")} onPress={exit.confirmDelete} />
      {exit.problem ? <Text variant="error">{exit.problem}</Text> : null}
    </View>
  );
}
