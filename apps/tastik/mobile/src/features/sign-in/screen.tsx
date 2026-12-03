import { useSendSignInCode, useSignIn } from "@tastik/client";
import { emailSchema, signInCodeSchema } from "@tastik/contracts";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.tsx";
import { Button, FormScreen, Text, TextField, useLanguage } from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";

export function SignInScreen() {
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const sendCode = useSendSignInCode();
  const signIn = useSignIn();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string>();
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string>();

  function send(address: string) {
    const valid = emailSchema.safeParse(address.trim());
    if (!valid.success) {
      setProblem(t("signIn.error.invalid_email"));
      return;
    }
    setProblem(undefined);
    sendCode.mutate(
      { email: valid.data },
      {
        onSuccess: () => {
          setSentTo(valid.data);
          setCode("");
        },
        onError: (error) => setProblem(problemMessage(t, error)),
      },
    );
  }

  function submit(address: string) {
    if (!signInCodeSchema.safeParse(code).success) {
      setProblem(t("signIn.error.invalid_code"));
      return;
    }
    setProblem(undefined);
    signIn.mutate(
      { email: address, code: code.trim() },
      {
        onSuccess: () => analytics.signedIn(),
        onError: (error) => setProblem(problemMessage(t, error)),
      },
    );
  }

  if (sentTo === undefined) {
    return (
      <FormScreen>
        <Text variant="quiet">{t("signIn.lead")}</Text>
        <TextField
          label={t("signIn.email")}
          value={email}
          onChange={setEmail}
          placeholder={t("signIn.emailPlaceholder")}
          keyboard="email"
          onSubmit={() => send(email)}
          error={problem}
          autoFocus
        />
        <Button
          label={t("signIn.sendCode")}
          onPress={() => send(email)}
          disabled={sendCode.isPending}
        />
      </FormScreen>
    );
  }

  return (
    <FormScreen>
      <Text variant="quiet">{t("signIn.sent", { email: sentTo })}</Text>
      <TextField
        label={t("signIn.code")}
        value={code}
        onChange={setCode}
        keyboard="code"
        onSubmit={() => submit(sentTo)}
        error={problem}
        autoFocus
      />
      <Button
        label={t("signIn.submit")}
        onPress={() => submit(sentTo)}
        disabled={signIn.isPending}
      />
      <Button
        kind="secondary"
        label={t("signIn.resend")}
        onPress={() => send(sentTo)}
        disabled={sendCode.isPending}
      />
      <Button
        kind="secondary"
        label={t("signIn.otherEmail")}
        onPress={() => {
          setSentTo(undefined);
          setProblem(undefined);
        }}
      />
    </FormScreen>
  );
}
