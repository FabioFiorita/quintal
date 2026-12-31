import { Button, hasError, SettingsBlock, SettingsRow, TextField } from "@quintal/ui/web";
import { useForm, useSelector } from "@tanstack/react-form";
import { ShieldCheckIcon } from "lucide-react";
import { use, useState } from "react";
import { authenticatorKey } from "../client/two-factor.ts";
import {
  passwordCheckSchema,
  twoFactorCodeSchema,
  type SignInMethod,
  type TwoFactorSetup,
} from "../contracts/schemas.ts";
import type { AccountResult } from "./account-app.ts";
import { useWebAccountLanguage } from "./account-language.ts";
import { QrCode } from "./qr-code.tsx";
import { CreatePasswordRow } from "./sign-in-methods.tsx";
import { StaysOpen } from "./stays-open.ts";

type Step = "idle" | "password" | "scan" | "backup";

interface TwoStepChanges {
  setUp: AccountResult<"useSetUpTwoFactor">;
  confirm: AccountResult<"useConfirmTwoFactor">;
  turnOff: AccountResult<"useTurnOffTwoFactor">;
}

export function TwoStepSignIn({
  email,
  enabled,
  methods,
  changes,
  addPassword,
}: {
  email: string;
  enabled: boolean;
  methods: SignInMethod[] | undefined;
  changes: TwoStepChanges;
  addPassword: AccountResult<"useRequestPasswordReset">;
}) {
  const { t } = useWebAccountLanguage();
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
        email={email}
        send={addPassword}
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
            onClick={() => {
              for (const change of Object.values(changes)) change.reset();
              setStep("password");
            }}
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
          changes={changes}
          onTurnedOff={reset}
          onSetUp={(result) => {
            setSetup(result);
            setStep("scan");
          }}
          onCancel={reset}
        />
      ) : null}
      {step === "scan" && setup ? (
        <CodeStep
          setup={setup}
          confirm={changes.confirm}
          onConfirmed={() => setStep("backup")}
          onCancel={reset}
        />
      ) : null}
      {step === "backup" && setup ? <BackupCodes codes={setup.backupCodes} onDone={reset} /> : null}
    </SettingsBlock>
  );
}

function BackupCodes({ codes, onDone }: { codes: readonly string[]; onDone: () => void }) {
  const { t } = useWebAccountLanguage();
  return (
    <>
      <p className="font-medium">{t("twoStep.backupTitle")}</p>
      <p className="text-muted-foreground">{t("twoStep.backupLead")}</p>
      <ul
        ref={use(StaysOpen)}
        aria-label={t("twoStep.backupTitle")}
        className="grid grid-cols-2 gap-x-6 gap-y-1 font-mono text-sm"
      >
        {codes.map((backup) => (
          <li key={backup}>{backup}</li>
        ))}
      </ul>
      <Button type="button" onClick={onDone}>
        {t("twoStep.done")}
      </Button>
    </>
  );
}

function PasswordStep({
  enabled,
  changes: { setUp, turnOff },
  onTurnedOff,
  onSetUp,
  onCancel,
}: {
  enabled: boolean;
  changes: TwoStepChanges;
  onTurnedOff: () => void;
  onSetUp: (setup: TwoFactorSetup) => void;
  onCancel: () => void;
}) {
  const { t, problemText } = useWebAccountLanguage();
  const form = useForm({
    defaultValues: { password: "" },
    validators: { onSubmit: passwordCheckSchema },
    onSubmit: ({ value }) => {
      if (enabled) turnOff.mutate(value, { onSuccess: onTurnedOff });
      else setUp.mutate(value, { onSuccess: onSetUp });
    },
  });
  const refused = useSelector(form.store, (state) => hasError(state.fieldMeta.password));
  const failure = [setUp, turnOff].find((mutation) => mutation.isError)?.error;
  const problem = refused
    ? t("signIn.error.wrong_password")
    : failure
      ? problemText(failure)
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
            error={problem}
            focusOnMount
          />
        )}
      </form.Field>
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          aria-label={enabled ? t("twoStep.turnOff") : undefined}
          loading={setUp.isPending || turnOff.isPending}
        >
          {enabled ? t("account.turnOff") : t("twoStep.continue")}
        </Button>
        <Button variant="ghost" type="button" onClick={onCancel}>
          {t("app.cancel")}
        </Button>
      </div>
    </form>
  );
}

function CodeStep({
  setup,
  confirm,
  onConfirmed,
  onCancel,
}: {
  setup: TwoFactorSetup;
  confirm: TwoStepChanges["confirm"];
  onConfirmed: () => void;
  onCancel: () => void;
}) {
  const { t, problemText } = useWebAccountLanguage();
  const form = useForm({
    defaultValues: { code: "" },
    validators: { onSubmit: twoFactorCodeSchema },
    onSubmit: ({ value }) => confirm.mutate(value, { onSuccess: onConfirmed }),
  });
  const refused = useSelector(form.store, (state) => hasError(state.fieldMeta.code));
  const problem = refused
    ? t("signIn.error.wrong_code")
    : confirm.isError
      ? problemText(confirm.error)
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
            error={problem}
          />
        )}
      </form.Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={confirm.isPending}>
          {t("twoStep.confirm")}
        </Button>
        <Button variant="ghost" type="button" onClick={onCancel}>
          {t("app.cancel")}
        </Button>
      </div>
    </form>
  );
}
