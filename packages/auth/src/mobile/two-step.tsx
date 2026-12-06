import { Button, LinkRow, Sheet, Text, TextField } from "@quintal/ui/mobile";
import { useState } from "react";
import { Linking, View } from "react-native";
import type {
  PasswordCheck,
  Session,
  TwoFactorCode,
  TwoFactorSetup,
} from "../contracts/schemas.ts";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import type { AccountScreenProduct } from "./wording.ts";

type Step = "idle" | "password" | "add" | "backup";

function authenticatorKey(link: string) {
  return decodeURIComponent(/[?&]secret=([^&]+)/.exec(link)?.[1] ?? "");
}

export function TwoStepSignIn({
  product,
  enabled,
  setUp,
  confirm,
  turnOff,
}: {
  product: AccountScreenProduct;
  enabled: boolean;
  setUp: AccountMutation<PasswordCheck, TwoFactorSetup>;
  confirm: AccountMutation<TwoFactorCode, Session>;
  turnOff: AccountMutation<PasswordCheck>;
}) {
  const t = wordsFor(product);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("idle");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState<TwoFactorSetup>();
  const [problem, setProblem] = useState<string>();
  const onError = (error: unknown) => setProblem(product.failure(error).message);
  const busy = setUp.isPending || confirm.isPending || turnOff.isPending;

  function reset() {
    setStep("idle");
    setPassword("");
    setCode("");
    setSetup(undefined);
    setProblem(undefined);
  }

  function close() {
    reset();
    setOpen(false);
  }

  function submitPassword() {
    setProblem(undefined);
    if (enabled) {
      turnOff.mutate({ password }, { onSuccess: close, onError });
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
          <Button kind="secondary" label={t("account.cancel")} onPress={close} />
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
          <Button kind="secondary" label={t("account.cancel")} onPress={close} />
        </>
      );
    }

    if (step === "backup" && setup) {
      return (
        <>
          <Text variant="heading">{t("twoStep.backupTitle")}</Text>
          <Text variant="quiet">{t("twoStep.backupLead")}</Text>
          <Text selectable>{setup.backupCodes.join("\n")}</Text>
          <Button label={t("twoStep.done")} onPress={close} />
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

  return (
    <>
      <LinkRow
        label={t("twoStep.title")}
        value={enabled ? t("twoStep.statusOn") : t("twoStep.statusOff")}
        onPress={() => setOpen(true)}
      />
      <Sheet open={open} title={t("twoStep.title")} closeLabel={t("account.close")} onClose={close}>
        <View className="gap-3 px-2">{open ? steps() : null}</View>
      </Sheet>
    </>
  );
}
