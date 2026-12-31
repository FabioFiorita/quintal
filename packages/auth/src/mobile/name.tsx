import { ActionScreen, MainAction, Text, TextField } from "@quintal/ui/mobile";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { changeNameSchema, type ChangeName, type Session } from "../contracts/schemas.ts";
import type { AccountMutation } from "../client/account-mutation.ts";
import type { SettingsApp } from "./settings-app.ts";
import { useAccountLanguage } from "./language.ts";

export interface NameFormProps {
  session: Session | null | undefined;
  changeName: AccountMutation<ChangeName, Session>;
  detail?: string;
  submit: string;
  onSaved: () => void;
}

export function NameForm({ session, changeName, detail, submit, onSaved }: NameFormProps) {
  const { t, problemText } = useAccountLanguage();
  const [name, setName] = useState(session?.account.name ?? "");
  const [problem, setProblem] = useState<string>();

  function save() {
    const parsed = changeNameSchema.safeParse({ name });
    if (!parsed.success) {
      setProblem(t("signIn.error.invalid_name"));
      return;
    }
    setProblem(undefined);
    changeName.mutate(parsed.data, {
      onSuccess: onSaved,
      onError: (error) => setProblem(problemText(error)),
    });
  }

  return (
    <View className="gap-3">
      <TextField
        label={t("displayName.label")}
        value={name}
        onChange={(value) => {
          setName(value);
          setProblem(undefined);
        }}
        onSubmit={save}
        error={problem}
      />
      {detail ? <Text variant="quiet">{detail}</Text> : null}
      <MainAction label={submit} onPress={save} loading={changeName.isPending} />
    </View>
  );
}

export function NameScreen({ app }: { app: SettingsApp }) {
  const router = useRouter();
  const { t } = useAccountLanguage();
  return (
    <ActionScreen>
      <NameForm
        session={app.session}
        changeName={app.changeName}
        detail={app.nameDetail}
        submit={t("displayName.save")}
        onSaved={() => router.back()}
      />
    </ActionScreen>
  );
}
