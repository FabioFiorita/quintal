import { ActionRow, Button, FormScreen, InfoRow, LinkRow, Rows, Text } from "@quintal/ui/mobile";
import { useState, type ReactNode } from "react";
import { Alert, View } from "react-native";
import type { Session } from "../contracts/schemas.ts";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import type { AccountScreenProduct } from "./wording.ts";

export interface AccountScreenProps {
  product: AccountScreenProduct;
  session: Session | null | undefined;
  signOut: AccountMutation<void>;
  signOutEverywhere: AccountMutation<void>;
  deleteAccount: AccountMutation<void>;
  openTwoStep: () => void;
  profile?: ReactNode;
  settings?: ReactNode;
  help?: ReactNode;
  footer?: ReactNode;
  deleteNotice?: string | null;
  deleteAlternative?: { label: string; onPress: () => void };
}

export function AccountScreen({
  product,
  session,
  signOut,
  signOutEverywhere,
  deleteAccount,
  openTwoStep,
  profile,
  settings,
  help,
  footer,
  deleteNotice,
  deleteAlternative,
}: AccountScreenProps) {
  const t = wordsFor(product);
  const [problem, setProblem] = useState<string>();
  const [deleting, setDeleting] = useState(false);
  const email = session?.account.email ?? "";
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
          setDeleting(true);
        },
      },
    ]);
  }

  const busy = signOut.isPending || signOutEverywhere.isPending || deleteAccount.isPending;
  if (deleting) {
    return (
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
            disabled={busy}
            onPress={() => {
              setProblem(undefined);
              deleteAccount.mutate(undefined, { onError });
            }}
          />
        </View>
        {problem ? <Text variant="error">{problem}</Text> : null}
      </FormScreen>
    );
  }
  return (
    <FormScreen>
      <Rows>
        <InfoRow label={t("account.signedInAs")} detail={email} selectable />
        {profile}
      </Rows>
      {settings}
      <Rows title={t("account.security")}>
        <LinkRow
          label={t("twoStep.title")}
          value={session?.account.twoFactorEnabled ? t("twoStep.statusOn") : t("twoStep.statusOff")}
          onPress={openTwoStep}
        />
        <ActionRow
          label={t("signOutEverywhere.action")}
          onPress={confirmSignOutEverywhere}
          disabled={busy}
        />
      </Rows>
      {help}
      <Rows>
        <ActionRow label={t("account.signOut")} onPress={confirmSignOut} disabled={busy} />
      </Rows>
      <Rows>
        <ActionRow
          label={t("deleteAccount.action")}
          destructive
          onPress={confirmDelete}
          disabled={busy}
        />
      </Rows>
      {problem ? <Text variant="error">{problem}</Text> : null}
      {footer}
    </FormScreen>
  );
}
