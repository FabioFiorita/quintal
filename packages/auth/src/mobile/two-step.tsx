import { ActionScreen, Button, MainAction, Text, TextField } from "@quintal/ui/mobile";
import { Stack, usePreventRemove } from "expo-router";
import { useState } from "react";
import { Linking } from "react-native";
import type {
  PasswordCheck,
  RequestPasswordReset,
  Session,
  TwoFactorCode,
  TwoFactorSetup,
} from "../contracts/schemas.ts";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import { useCreatePassword } from "./sign-in-methods.tsx";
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
  password: { has: boolean | undefined; addPassword: AccountMutation<RequestPasswordReset> };
  onDone: () => void;
}

const previousStep: Partial<Record<Step, Step>> = { password: "status", add: "password" };

export function TwoStepScreen({
  product,
  session,
  setUpTwoFactor,
  confirmTwoFactor,
  turnOffTwoFactor,
  password: passwordMethod,
  onDone,
}: TwoStepScreenProps) {
  const t = wordsFor(product);
  const enabled = session?.account.twoFactorEnabled ?? false;
  const createPassword = useCreatePassword({
    product,
    email: session?.account.email ?? "",
    addPassword: passwordMethod.addPassword,
  });
  const [step, setStep] = useState<Step>("status");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState<TwoFactorSetup>();
  const [problem, setProblem] = useState<string>();
  const onError = (error: unknown) => setProblem(product.failure(error).message);
  const showingBackupCodes = step === "backup";
  const allowLeaving = usePreventRemove(step !== "status", () => {
    const back = previousStep[step];
    if (!back) return;
    setProblem(undefined);
    setStep(back);
  });

  function leave() {
    setStep("status");
    allowLeaving();
    onDone();
  }

  function submitPassword() {
    setProblem(undefined);
    if (enabled) {
      turnOffTwoFactor.mutate({ password }, { onSuccess: leave, onError });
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
          />
          <MainAction
            label={enabled ? t("twoStep.turnOff") : t("twoStep.continue")}
            onPress={submitPassword}
            loading={setUpTwoFactor.isPending || turnOffTwoFactor.isPending}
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
            keyboard="authenticatorCode"
            onSubmit={submitCode}
            error={problem}
          />
          <MainAction
            label={t("twoStep.confirm")}
            onPress={submitCode}
            loading={confirmTwoFactor.isPending}
          />
        </>
      );
    }

    if (step === "backup" && setup) {
      return (
        <>
          <Text variant="heading">{t("twoStep.backupTitle")}</Text>
          <Text variant="quiet">{t("twoStep.backupLead")}</Text>
          <Text selectable>{setup.backupCodes.join("\n")}</Text>
          <MainAction label={t("twoStep.done")} onPress={leave} />
        </>
      );
    }

    if (!enabled && passwordMethod.has === false) {
      return (
        <>
          <Text variant="quiet">{t("twoStep.needsPassword")}</Text>
          {createPassword.sent ? (
            <Text>{createPassword.sentText}</Text>
          ) : (
            <MainAction
              label={t("signInMethods.addPassword")}
              onPress={createPassword.confirm}
              loading={passwordMethod.addPassword.isPending}
            />
          )}
          {createPassword.problem ? <Text variant="error">{createPassword.problem}</Text> : null}
        </>
      );
    }

    return (
      <>
        <Text variant="quiet">{enabled ? t("twoStep.on") : t("twoStep.off")}</Text>
        <MainAction
          label={enabled ? t("twoStep.turnOff") : t("twoStep.turnOn")}
          onPress={() => setStep("password")}
        />
      </>
    );
  }

  return (
    <ActionScreen>
      <Stack.Screen
        options={{ title: t("twoStep.title"), headerBackVisible: !showingBackupCodes }}
      />
      {steps()}
    </ActionScreen>
  );
}
