import { ActionScreen, MainAction, Text, TextField } from "@quintal/ui/mobile";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { changePasswordSchema } from "../contracts/schemas.ts";
import { accountFailure } from "../client/account-failure.ts";
import type { SettingsApp } from "./settings-app.ts";
import { useAccountLanguage } from "./language.ts";

interface Problem {
  field: "current" | "new";
  message: string;
}

export function ChangePasswordScreen({ app }: { app: SettingsApp }) {
  const router = useRouter();
  const { t, problemText } = useAccountLanguage();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [problem, setProblem] = useState<Problem>();

  function save() {
    const parsed = changePasswordSchema.safeParse({ currentPassword, newPassword });
    if (!parsed.success) {
      setProblem(
        currentPassword === ""
          ? { field: "current", message: t("signIn.error.wrong_password") }
          : { field: "new", message: t("signUp.passwordHint") },
      );
      return;
    }
    setProblem(undefined);
    app.changePassword.mutate(parsed.data, {
      onSuccess: () => router.back(),
      onError: (error) => {
        setProblem(
          accountFailure(error) === "invalid_password"
            ? { field: "new", message: t("signUp.passwordHint") }
            : { field: "current", message: problemText(error) },
        );
      },
    });
  }

  return (
    <ActionScreen>
      <View className="gap-3">
        <TextField
          label={t("changePassword.current")}
          value={currentPassword}
          keyboard="password"
          autoFocus
          onChange={(value) => {
            setCurrentPassword(value);
            setProblem(undefined);
          }}
          error={problem?.field === "current" ? problem.message : undefined}
        />
        <TextField
          label={t("changePassword.new")}
          value={newPassword}
          keyboard="newPassword"
          onChange={(value) => {
            setNewPassword(value);
            setProblem(undefined);
          }}
          onSubmit={save}
          error={problem?.field === "new" ? problem.message : undefined}
        />
        {problem?.field === "new" ? null : <Text variant="quiet">{t("signUp.passwordHint")}</Text>}
        <MainAction
          label={t("changePassword.title")}
          onPress={save}
          loading={app.changePassword.isPending}
        />
      </View>
    </ActionScreen>
  );
}
