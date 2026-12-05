import { AccountScreen as SharedAccountScreen } from "@quintal/auth/mobile";
import {
  useConfirmTwoFactor,
  useDeleteAccount,
  useMedicines,
  useResendVerification,
  useSession,
  useSetUpTwoFactor,
  useSignOut,
  useSignOutEverywhere,
  useTurnOffTwoFactor,
} from "@capshug/client";
import { useRouter } from "expo-router";
import { Button, useLanguage } from "../../ui/index.ts";
import { useAccountScreenProduct } from "./product.ts";

function ArchivedMedicinesRow() {
  const { t } = useLanguage();
  const router = useRouter();
  const archived = useMedicines().data?.filter(({ status }) => status === "archived").length ?? 0;
  return (
    <Button
      kind="secondary"
      label={
        archived > 0 ? t("archived.titleWithNumber", { number: archived }) : t("archived.title")
      }
      onPress={() => router.push("/archived-medicines")}
    />
  );
}

export function AccountScreen() {
  return (
    <SharedAccountScreen
      product={useAccountScreenProduct()}
      session={useSession().data}
      resendVerification={useResendVerification()}
      signOut={useSignOut()}
      signOutEverywhere={useSignOutEverywhere()}
      deleteAccount={useDeleteAccount()}
      setUpTwoFactor={useSetUpTwoFactor()}
      confirmTwoFactor={useConfirmTwoFactor()}
      turnOffTwoFactor={useTurnOffTwoFactor()}
      section={<ArchivedMedicinesRow />}
    />
  );
}
