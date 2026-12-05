import {
  useConfirmTwoFactor,
  useSession,
  useSetUpTwoFactor,
  useTurnOffTwoFactor,
} from "@tastik/client";
import type { TwoFactorSetup } from "@quintal/auth/contracts";
import { useState, type FormEvent } from "react";
import { useLanguage } from "../../language.tsx";
import { QrCode } from "../../ui/qr-code.tsx";
import { Button } from "@quintal/ui/shadcn/button";
import { ShieldCheckIcon } from "../../ui/icons.ts";
import { SettingsBlock, SettingsRow } from "../../ui/settings.tsx";
import { TextField } from "@quintal/ui/web";
import { accountFailure } from "../sign-in/failure.ts";

type Step = "idle" | "password" | "scan" | "backup";

function authenticatorKey(link: string) {
  return new URL(link).searchParams.get("secret") ?? "";
}

export function TwoStepSignIn() {
  const { t } = useLanguage();
  const session = useSession();
  const enabled = session.data?.account.twoFactorEnabled ?? false;
  const setUp = useSetUpTwoFactor();
  const confirm = useConfirmTwoFactor();
  const turnOff = useTurnOffTwoFactor();
  const [step, setStep] = useState<Step>("idle");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState<TwoFactorSetup>();
  const failure = [setUp, confirm, turnOff].find((mutation) => mutation.isError)?.error;

  function reset() {
    setStep("idle");
    setPassword("");
    setCode("");
    setSetup(undefined);
    setUp.reset();
    confirm.reset();
    turnOff.reset();
  }

  function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enabled) {
      turnOff.mutate({ password }, { onSuccess: reset });
      return;
    }
    setUp.mutate(
      { password },
      {
        onSuccess: (result) => {
          setSetup(result);
          setPassword("");
          setStep("scan");
        },
      },
    );
  }

  function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    confirm.mutate({ code }, { onSuccess: () => setStep("backup") });
  }

  const problem = failure ? (
    <p role="alert" className="text-sm text-destructive">
      {t(accountFailure(failure))}
    </p>
  ) : null;

  if (step === "idle") {
    return (
      <SettingsRow
        icon={<ShieldCheckIcon />}
        title={t("twoStep.title")}
        description={enabled ? t("twoStep.on") : t("twoStep.off")}
        action={
          <Button
            variant="outline"
            type="button"
            aria-label={enabled ? t("twoStep.turnOff") : t("twoStep.turnOn")}
            onClick={() => setStep("password")}
          >
            {enabled ? t("account.turnOff") : t("account.turnOn")}
          </Button>
        }
      />
    );
  }

  return (
    <SettingsBlock>
      <p className="font-medium">{t("twoStep.title")}</p>
      {step === "password" ? (
        <form
          noValidate
          onSubmit={submitPassword}
          aria-label={t("twoStep.title")}
          className="grid w-full gap-4"
        >
          <p className="text-muted-foreground">{t("twoStep.passwordLead")}</p>
          <TextField
            label={t("twoStep.password")}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(value) => {
              setPassword(value);
              setUp.reset();
              turnOff.reset();
            }}
            focusOnMount
          />
          {problem}
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              aria-label={enabled ? t("twoStep.turnOff") : undefined}
              disabled={setUp.isPending || turnOff.isPending}
            >
              {enabled ? t("account.turnOff") : t("twoStep.continue")}
            </Button>
            <Button variant="ghost" type="button" onClick={reset}>
              {t("list.cancel")}
            </Button>
          </div>
        </form>
      ) : null}
      {step === "scan" && setup ? (
        <form
          noValidate
          onSubmit={submitCode}
          aria-label={t("twoStep.title")}
          className="grid w-full gap-4"
        >
          <p className="text-muted-foreground">{t("twoStep.scan")}</p>
          <QrCode value={setup.authenticatorLink} label={t("twoStep.title")} />
          <p className="text-sm break-all text-muted-foreground">
            {t("twoStep.key", { key: authenticatorKey(setup.authenticatorLink) })}
          </p>
          <TextField
            label={t("twoStep.code")}
            type="code"
            autoComplete="one-time-code"
            value={code}
            onChange={(value) => {
              setCode(value);
              confirm.reset();
            }}
          />
          {problem}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={confirm.isPending}>
              {t("twoStep.confirm")}
            </Button>
            <Button variant="ghost" type="button" onClick={reset}>
              {t("list.cancel")}
            </Button>
          </div>
        </form>
      ) : null}
      {step === "backup" && setup ? (
        <>
          <p className="font-medium">{t("twoStep.backupTitle")}</p>
          <p className="text-muted-foreground">{t("twoStep.backupLead")}</p>
          <ul
            aria-label={t("twoStep.backupTitle")}
            className="grid grid-cols-2 gap-x-6 gap-y-1 font-mono text-sm"
          >
            {setup.backupCodes.map((backup) => (
              <li key={backup}>{backup}</li>
            ))}
          </ul>
          <Button type="button" onClick={reset}>
            {t("twoStep.done")}
          </Button>
        </>
      ) : null}
    </SettingsBlock>
  );
}
