import { Button, FormScreen, Text } from "@quintal/ui/mobile";
import { useState } from "react";
import { Alert, View } from "react-native";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import type { AccountScreenProduct } from "./wording.ts";

export interface AccountExitOptions {
  product: AccountScreenProduct;
  email: string;
  signOut: AccountMutation<void>;
  deleteAccount: AccountMutation<void>;
  deleteNotice?: string | null;
  deleteAlternative?: { label: string; onPress: () => void };
}

export function useAccountExit({
  product,
  email,
  signOut,
  deleteAccount,
  deleteNotice,
  deleteAlternative,
}: AccountExitOptions) {
  const t = wordsFor(product);
  const [problem, setProblem] = useState<string>();
  const [deleting, setDeleting] = useState(false);
  const onError = (error: unknown) => setProblem(product.failure(error).message);

  function confirmSignOut() {
    Alert.alert(t("signOut.confirm", { email }), t("signOut.detail"), [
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

export function AccountExitActions({
  product,
  exit,
}: {
  product: AccountScreenProduct;
  exit: AccountExit;
}) {
  const t = wordsFor(product);
  return (
    <View className="gap-3">
      <Button kind="secondary" label={t("account.signOut")} onPress={exit.confirmSignOut} />
      <Button kind="danger" label={t("deleteAccount.action")} onPress={exit.confirmDelete} />
      {exit.problem ? <Text variant="error">{exit.problem}</Text> : null}
    </View>
  );
}
