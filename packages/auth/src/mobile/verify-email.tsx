import {
  ActionScreen,
  Icon,
  IconButton,
  MainAction,
  SecondaryAction,
  StepRow,
  Text,
} from "@quintal/ui/mobile";
import type { ReactNode } from "react";
import { View } from "react-native";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import { useVerifyEmail, type SessionCheck } from "../client/verify-email.ts";
import type { AccountScreenProduct } from "./wording.ts";

function unbrokenAddress(email: string) {
  return email.replace(/[.@-]/g, "\u2060$&\u2060");
}

export interface VerifyEmailScreenProps {
  product: AccountScreenProduct;
  session: SessionCheck;
  resendVerification: AccountMutation<void>;
  signOut: AccountMutation<void>;
  progress?: ReactNode;
}

export function VerifyEmailScreen({
  product,
  session,
  resendVerification,
  signOut,
  progress,
}: VerifyEmailScreenProps) {
  const t = wordsFor(product);
  const { email, notice, checking, resending, check, resend } = useVerifyEmail(
    product,
    session,
    resendVerification,
  );

  return (
    <ActionScreen
      header={
        <StepRow
          left={
            <IconButton
              icon="back"
              label={t("verifyEmail.useOther")}
              onPress={() => signOut.mutate()}
              disabled={checking || resending}
              loading={signOut.isPending}
            />
          }
        >
          {progress}
        </StepRow>
      }
    >
      <View className="size-16 items-center justify-center rounded-full bg-primary/10">
        <Icon name="mail" size={30} tone="brand" />
      </View>
      <View className="gap-2">
        <Text variant="title">{t("verifyEmail.title")}</Text>
        <Text variant="quiet">{t("verifyEmail.lead", { email: unbrokenAddress(email) })}</Text>
      </View>
      {notice?.kind === "notYet" || notice?.kind === "resent" ? (
        <Text variant="quiet">
          {t(notice.kind === "notYet" ? "verifyEmail.notYet" : "verifyEmail.resent")}
        </Text>
      ) : notice ? (
        <Text variant="error">{notice.message}</Text>
      ) : null}
      <MainAction
        label={t("verifyEmail.check")}
        onPress={check}
        disabled={resending}
        loading={checking}
      />
      <SecondaryAction
        label={t("verifyEmail.resend")}
        onPress={resend}
        disabled={checking}
        loading={resending}
      />
    </ActionScreen>
  );
}
