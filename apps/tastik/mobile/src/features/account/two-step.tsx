import {
  useConfirmTwoFactor,
  useSession,
  useSetUpTwoFactor,
  useTurnOffTwoFactor,
} from "@tastik/client";
import type { TwoFactorSetup } from "@quintal/auth/contracts";
import { useState } from "react";
import { Linking } from "react-native";
import { Button, Text, TextField, useLanguage } from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";

type Step = "idle" | "password" | "add" | "backup";

function authenticatorKey(link: string) {
  return decodeURIComponent(/[?&]secret=([^&]+)/.exec(link)?.[1] ?? "");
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
  const [problem, setProblem] = useState<string>();
  const onError = (error: unknown) => setProblem(problemMessage(t, error));
  const busy = setUp.isPending || confirm.isPending || turnOff.isPending;

  function reset() {
    setStep("idle");
    setPassword("");
    setCode("");
    setSetup(undefined);
    setProblem(undefined);
  }

  function submitPassword() {
    setProblem(undefined);
    if (enabled) {
      turnOff.mutate({ password }, { onSuccess: reset, onError });
      return;
    }
    setUp.mutate(
      { password },
      {
        onSuccess: (result) => {
          setSetup(result);
          setPassword("");
          setStep("add");
        },
        onError,
      },
    );
  }

  function submitCode() {
    setProblem(undefined);
    confirm.mutate({ code }, { onSuccess: () => setStep("backup"), onError });
  }

  if (step === "password") {
    return (
      <>
        <Text variant="quiet">{t("twoStep.passwordLead")}</Text>
        <TextField
          label={t("twoStep.password")}
          value={password}
          onChange={setPassword}
          keyboard="password"
          onSubmit={submitPassword}
          error={problem}
          autoFocus
        />
        <Button
          label={enabled ? t("twoStep.turnOff") : t("twoStep.continue")}
          onPress={submitPassword}
          disabled={busy}
        />
        <Button kind="secondary" label={t("list.cancel")} onPress={reset} />
      </>
    );
  }

  if (step === "add" && setup) {
    return (
      <>
        <Text variant="quiet">{t("twoStep.add")}</Text>
        <Button
          kind="secondary"
          label={t("twoStep.openApp")}
          onPress={() => void Linking.openURL(setup.authenticatorLink).catch(() => undefined)}
        />
        <Text selectable>
          {t("twoStep.key", { key: authenticatorKey(setup.authenticatorLink) })}
        </Text>
        <TextField
          label={t("twoStep.code")}
          value={code}
          onChange={setCode}
          keyboard="oneTimeCode"
          onSubmit={submitCode}
          error={problem}
        />
        <Button label={t("twoStep.confirm")} onPress={submitCode} disabled={busy} />
        <Button kind="secondary" label={t("list.cancel")} onPress={reset} />
      </>
    );
  }

  if (step === "backup" && setup) {
    return (
      <>
        <Text variant="heading">{t("twoStep.backupTitle")}</Text>
        <Text variant="quiet">{t("twoStep.backupLead")}</Text>
        <Text selectable>{setup.backupCodes.join("\n")}</Text>
        <Button label={t("twoStep.done")} onPress={reset} />
      </>
    );
  }

  return (
    <>
      <Text variant="quiet">{enabled ? t("twoStep.on") : t("twoStep.off")}</Text>
      <Button
        kind="secondary"
        label={enabled ? t("twoStep.turnOff") : t("twoStep.turnOn")}
        onPress={() => setStep("password")}
      />
    </>
  );
}
