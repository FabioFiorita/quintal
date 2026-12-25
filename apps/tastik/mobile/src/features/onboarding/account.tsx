import { useSession } from "@tastik/client";
import type { ComponentProps } from "react";
import { LoadingWhile, useLanguage } from "../../ui/index.ts";
import { useEntry } from "../paywall/entry-gate.tsx";
import { CreateAccountForm } from "../account/screens.tsx";

type FormProps = ComponentProps<typeof CreateAccountForm>;

export function OnboardingAccount({
  onStart = () => {},
  mode,
  onModeChange,
}: Omit<FormProps, "onStart"> & Partial<Pick<FormProps, "onStart">>) {
  const { t } = useLanguage();
  const session = useSession();
  const { ready } = useEntry();
  return (
    <LoadingWhile
      waiting={session.data?.account.emailVerified === true && !ready}
      label={t("app.title")}
    >
      <CreateAccountForm onStart={onStart} mode={mode} onModeChange={onModeChange} />
    </LoadingWhile>
  );
}
