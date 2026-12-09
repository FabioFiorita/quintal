import { Button, FormScreen, Text, TextLink } from "@quintal/ui/mobile";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import { useVerifyEmail, type SessionCheck } from "../client/verify-email.ts";
import type { AccountScreenProduct } from "./wording.ts";

export interface VerifyEmailScreenProps {
  product: AccountScreenProduct;
  session: SessionCheck;
  resendVerification: AccountMutation<void>;
  signOut: AccountMutation<void>;
}

export function VerifyEmailScreen({
  product,
  session,
  resendVerification,
  signOut,
}: VerifyEmailScreenProps) {
  const t = wordsFor(product);
  const { email, notice, checking, resending, check, resend } = useVerifyEmail(
    product,
    session,
    resendVerification,
  );

  return (
    <FormScreen>
      <Text>{t("verifyEmail.lead", { email })}</Text>
      <Button
        label={t("verifyEmail.check")}
        onPress={check}
        disabled={resending}
        loading={checking}
      />
      <Button
        kind="secondary"
        label={t("verifyEmail.resend")}
        onPress={resend}
        disabled={checking}
        loading={resending}
      />
      {notice?.kind === "notYet" || notice?.kind === "resent" ? (
        <Text variant="quiet">
          {t(notice.kind === "notYet" ? "verifyEmail.notYet" : "verifyEmail.resent")}
        </Text>
      ) : notice ? (
        <Text variant="error">{notice.message}</Text>
      ) : null}
      <TextLink
        inline
        label={t("verifyEmail.useOther")}
        onPress={() => {
          if (!signOut.isPending) signOut.mutate();
        }}
      />
    </FormScreen>
  );
}
