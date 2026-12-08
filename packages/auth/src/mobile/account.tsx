import { ActionRow, FormScreen, InfoRow, LinkRow, Rows, Text } from "@quintal/ui/mobile";
import type { ReactNode } from "react";
import { Alert } from "react-native";
import { useAccountExit } from "./account-exit.tsx";
import { SignInMethodsRows, type AccountSignInMethods } from "./sign-in-methods.tsx";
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
  signInMethods: AccountSignInMethods;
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
  signInMethods,
  profile,
  settings,
  help,
  footer,
  deleteNotice,
  deleteAlternative,
}: AccountScreenProps) {
  const t = wordsFor(product);
  const email = session?.account.email ?? "";
  const exit = useAccountExit({
    product,
    email,
    signOut,
    deleteAccount,
    deleteNotice,
    deleteAlternative,
  });

  function confirmSignOutEverywhere() {
    Alert.alert(t("signOutEverywhere.confirm"), t("signOutEverywhere.detail", { email }), [
      { text: t("account.cancel"), style: "cancel" },
      {
        text: t("signOutEverywhere.action"),
        style: "destructive",
        onPress: () => {
          exit.clearProblem();
          signOutEverywhere.mutate(undefined, { onError: exit.onError });
        },
      },
    ]);
  }

  const busy = signOut.isPending || signOutEverywhere.isPending || deleteAccount.isPending;
  if (exit.finalStep) return exit.finalStep;
  return (
    <FormScreen>
      <Rows>
        <InfoRow label={t("account.signedInAs")} detail={email} selectable />
        {profile}
      </Rows>
      {settings}
      <SignInMethodsRows product={product} email={email} signInMethods={signInMethods} />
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
        <ActionRow label={t("account.signOut")} onPress={exit.confirmSignOut} disabled={busy} />
      </Rows>
      <Rows>
        <ActionRow
          label={t("deleteAccount.action")}
          destructive
          onPress={exit.confirmDelete}
          disabled={busy}
        />
      </Rows>
      {exit.problem ? <Text variant="error">{exit.problem}</Text> : null}
      {footer}
    </FormScreen>
  );
}
