import { Button, FormScreen, Text, TextField } from "@quintal/ui/mobile";
import { Stack, usePreventRemove } from "expo-router";
import { useState } from "react";
import { Linking } from "react-native";
import type {
  PasswordCheck,
  Session,
  TwoFactorCode,
  TwoFactorSetup,
} from "../contracts/schemas.ts";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import type { AccountScreenProduct } from "./wording.ts";

type Step = "status" | "password" | "add" | "backup";

function authenticatorKey(link: string) {
  return decodeURIComponent(/[?&]secret=([^&]+)/.exec(link)?.[1] ?? "");
}

export interface TwoStepScreenProps {
  product: AccountScreenProduct;
  session: Session | null | undefined;
  setUpTwoFactor: AccountMutation<PasswordCheck, TwoFactorSetup>;
  confirmTwoFactor: AccountMutation<TwoFactorCode, Session>;
  turnOffTwoFactor: AccountMutation<PasswordCheck>;
  onDone: () => void;
}

export function TwoStepScreen({
  product,
  session,
  setUpTwoFactor,
  confirmTwoFactor,
  turnOffTwoFactor,
  onDone,
}: TwoStepScreenProps) {
  const t = wordsFor(product);
  const enabled = session?.account.twoFactorEnabled ?? false;
  const [step, setStep] = useState<Step>("status");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState<TwoFactorSetup>();
  const [problem, setProblem] = useState<string>();
  const onError = (error: unknown) => setProblem(product.failure(error).message);
  const busy = setUpTwoFactor.isPending || confirmTwoFactor.isPending || turnOffTwoFactor.isPending;
  const showingBackupCodes = step === "backup";
  usePreventRemove(showingBackupCodes, () => undefined);

  function submitPassword() {
    setProblem(undefined);
    if (enabled) {
      turnOffTwoFactor.mutate({ password }, { onSuccess: onDone, onError });
      return;
    }
    setUpTwoFactor.mutate(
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
    confirmTwoFactor.mutate({ code }, { onSuccess: () => setStep("backup"), onError });
  }

  function steps() {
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
        </>
      );
    }

    if (step === "backup" && setup) {
      return (
        <>
          <Text variant="heading">{t("twoStep.backupTitle")}</Text>
          <Text variant="quiet">{t("twoStep.backupLead")}</Text>
          <Text selectable>{setup.backupCodes.join("\n")}</Text>
          <Button
            label={t("twoStep.done")}
            onPress={() => {
              setStep("status");
              onDone();
            }}
          />
        </>
      );
    }

    return (
      <>
        <Text variant="quiet">{enabled ? t("twoStep.on") : t("twoStep.off")}</Text>
        <Button
          label={enabled ? t("twoStep.turnOff") : t("twoStep.turnOn")}
          onPress={() => setStep("password")}
        />
      </>
    );
  }

  return (
    <FormScreen>
      <Stack.Screen
        options={{ title: t("twoStep.title"), headerBackVisible: !showingBackupCodes }}
      />
      {steps()}
    </FormScreen>
  );
}
