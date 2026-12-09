import {
  useConfirmTwoFactor,
  useSession,
  useSetUpTwoFactor,
  useSignInMethods,
  useTurnOffTwoFactor,
} from "@tastik/client";
import {
  passwordCheckSchema,
  twoFactorCodeSchema,
  type TwoFactorSetup,
} from "@quintal/auth/contracts";
import { useForm, useStore } from "@tanstack/react-form";
import { useId, useState } from "react";
import { useLanguage } from "../../language.tsx";
import { QrCode } from "../../ui/qr-code.tsx";
import { FieldError } from "@quintal/ui/shadcn/field";
import { ShieldCheckIcon } from "../../ui/icons.ts";
import { fieldErrors, hasError } from "../../ui/form.ts";
import { SettingsBlock, SettingsRow } from "../../ui/settings.tsx";
import { Button, TextField } from "@quintal/ui/web";
import { accountFailure } from "../sign-in/failure.ts";
import { CreatePasswordRow } from "./sign-in-methods.tsx";

type Step = "idle" | "password" | "scan" | "backup";

function authenticatorKey(link: string) {
  return new URL(link).searchParams.get("secret") ?? "";
}

export function TwoStepSignIn() {
  const { t } = useLanguage();
  const session = useSession();
  const enabled = session.data?.account.twoFactorEnabled ?? false;
  const methods = useSignInMethods().data;
  const [step, setStep] = useState<Step>("idle");
  const [setup, setSetup] = useState<TwoFactorSetup>();

  function reset() {
    setStep("idle");
    setSetup(undefined);
  }

  if (step === "idle" && !enabled && methods !== undefined && !methods.includes("password")) {
    return (
      <CreatePasswordRow
        icon={<ShieldCheckIcon />}
        title={t("twoStep.title")}
        lead={t("twoStep.needsPassword")}
        email={session.data?.account.email ?? ""}
      />
    );
  }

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
        <PasswordStep
          enabled={enabled}
          onTurnedOff={reset}
          onSetUp={(result) => {
            setSetup(result);
            setStep("scan");
          }}
          onCancel={reset}
        />
      ) : null}
      {step === "scan" && setup ? (
        <CodeStep setup={setup} onConfirmed={() => setStep("backup")} onCancel={reset} />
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

function PasswordStep({
  enabled,
  onTurnedOff,
  onSetUp,
  onCancel,
}: {
  enabled: boolean;
  onTurnedOff: () => void;
  onSetUp: (setup: TwoFactorSetup) => void;
  onCancel: () => void;
}) {
  const { t } = useLanguage();
  const setUp = useSetUpTwoFactor();
  const turnOff = useTurnOffTwoFactor();
  const errorId = useId();
  const form = useForm({
    defaultValues: { password: "" },
    validators: { onSubmit: ({ value }) => fieldErrors(passwordCheckSchema.safeParse(value)) },
    onSubmit: ({ value }) => {
      const parsed = passwordCheckSchema.safeParse(value);
      if (!parsed.success) return;
      if (enabled) turnOff.mutate(parsed.data, { onSuccess: onTurnedOff });
      else setUp.mutate(parsed.data, { onSuccess: onSetUp });
    },
  });
  const refused = useStore(form.store, (state) => hasError(state.fieldMeta.password));
  const failure = [setUp, turnOff].find((mutation) => mutation.isError)?.error;
  const problem = refused
    ? t("signIn.error.wrong_password")
    : failure
      ? t(accountFailure(failure))
      : undefined;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
      aria-label={t("twoStep.title")}
      className="grid w-full gap-4"
    >
      <p className="text-muted-foreground">{t("twoStep.passwordLead")}</p>
      <form.Field name="password">
        {(password) => (
          <TextField
            label={t("twoStep.password")}
            type="password"
            autoComplete="current-password"
            value={password.state.value}
            onChange={(value) => {
              password.handleChange(value);
              setUp.reset();
              turnOff.reset();
            }}
            invalid={refused}
            errorId={problem === undefined ? undefined : errorId}
            focusOnMount
          />
        )}
      </form.Field>
      {problem === undefined ? null : <FieldError id={errorId}>{problem}</FieldError>}
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          aria-label={enabled ? t("twoStep.turnOff") : undefined}
          loading={setUp.isPending || turnOff.isPending}
        >
          {enabled ? t("account.turnOff") : t("twoStep.continue")}
        </Button>
        <Button variant="ghost" type="button" onClick={onCancel}>
          {t("list.cancel")}
        </Button>
      </div>
    </form>
  );
}

function CodeStep({
  setup,
  onConfirmed,
  onCancel,
}: {
  setup: TwoFactorSetup;
  onConfirmed: () => void;
  onCancel: () => void;
}) {
  const { t } = useLanguage();
  const confirm = useConfirmTwoFactor();
  const errorId = useId();
  const form = useForm({
    defaultValues: { code: "" },
    validators: { onSubmit: ({ value }) => fieldErrors(twoFactorCodeSchema.safeParse(value)) },
    onSubmit: ({ value }) => {
      const parsed = twoFactorCodeSchema.safeParse(value);
      if (parsed.success) confirm.mutate(parsed.data, { onSuccess: onConfirmed });
    },
  });
  const refused = useStore(form.store, (state) => hasError(state.fieldMeta.code));
  const problem = refused
    ? t("signIn.error.wrong_code")
    : confirm.isError
      ? t(accountFailure(confirm.error))
      : undefined;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
      aria-label={t("twoStep.title")}
      className="grid w-full gap-4"
    >
      <p className="text-muted-foreground">{t("twoStep.scan")}</p>
      <QrCode value={setup.authenticatorLink} label={t("twoStep.title")} />
      <p className="text-sm break-all text-muted-foreground">
        {t("twoStep.key", { key: authenticatorKey(setup.authenticatorLink) })}
      </p>
      <form.Field name="code">
        {(code) => (
          <TextField
            label={t("twoStep.code")}
            type="code"
            autoComplete="one-time-code"
            value={code.state.value}
            onChange={(value) => {
              code.handleChange(value);
              confirm.reset();
            }}
            invalid={refused}
            errorId={problem === undefined ? undefined : errorId}
          />
        )}
      </form.Field>
      {problem === undefined ? null : <FieldError id={errorId}>{problem}</FieldError>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={confirm.isPending}>
          {t("twoStep.confirm")}
        </Button>
        <Button variant="ghost" type="button" onClick={onCancel}>
          {t("list.cancel")}
        </Button>
      </div>
    </form>
  );
}
