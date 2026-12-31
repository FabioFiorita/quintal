import { Button, Sheet, Text, useAskFirst } from "@quintal/ui/mobile";
import { useState } from "react";
import { View } from "react-native";
import type { AccountMutation } from "../client/account-mutation.ts";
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
  const askFirst = useAskFirst();
  const [problem, setProblem] = useState<string>();
  const [deleting, setDeleting] = useState(false);

  function confirmSignOut() {
    askFirst(t("signOut.confirm", { email }), signOutDetail?.() ?? t("signOut.detail"), {
      label: t("account.signOut"),
      danger: true,
      onPress: () => signOut.mutate(),
    });
  }

  function confirmDelete() {
    const detail = t("deleteAccount.detail", { email });
    askFirst(
      t("deleteAccount.confirm"),
      [detail, deleteNotice].filter(Boolean).join("\n\n"),
      ...(deleteAlternative ? [deleteAlternative] : []),
      {
        label: t("deleteAccount.action"),
        danger: true,
        onPress: () => {
          setProblem(undefined);
          setDeleting(true);
        },
      },
    );
  }

  const finalStep = (
    <Sheet
      open={deleting}
      title={t("deleteAccount.finalTitle")}
      locked={deleteAccount.isPending}
      onClose={() => setDeleting(false)}
    >
      <View className="gap-5 px-2">
        <Text center>{t("deleteAccount.finalDetail", { email })}</Text>
        <View className="gap-3">
          <Button
            label={t("deleteAccount.keep")}
            disabled={deleteAccount.isPending}
            onPress={() => setDeleting(false)}
          />
          <Button
            kind="danger"
            label={t("deleteAccount.finalAction")}
            loading={deleteAccount.isPending}
            onPress={() => {
              setProblem(undefined);
              deleteAccount.mutate(undefined, {
                onError: (error) => setProblem(problemText(error)),
                onSuccess: () => setDeleting(false),
              });
            }}
          />
        </View>
        {problem ? <Text variant="error">{problem}</Text> : null}
      </View>
    </Sheet>
  );

  return { confirmSignOut, confirmDelete, finalStep };
}

export type AccountExit = ReturnType<typeof useAccountExit>;

export function AccountExitActions({ exit }: { exit: AccountExit }) {
  const { t } = useAccountLanguage();
  return (
    <View className="gap-3">
      <Button kind="secondary" label={t("account.signOut")} onPress={exit.confirmSignOut} />
      <Button kind="danger" label={t("deleteAccount.action")} onPress={exit.confirmDelete} />
      {exit.finalStep}
    </View>
  );
}
