import { ActionScreen, MainAction, Text, TextField } from "@quintal/ui/mobile";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { changeNameSchema, type ChangeName, type Session } from "../contracts/schemas.ts";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import type { SettingsApp } from "./settings-app.ts";
import type { AccountScreenProduct } from "./wording.ts";

export interface NameFormProps {
  product: AccountScreenProduct;
  session: Session | null | undefined;
  changeName: AccountMutation<ChangeName, Session>;
  detail?: string;
  submit: string;
  onSaved: () => void;
}

export function NameForm({ product, session, changeName, detail, submit, onSaved }: NameFormProps) {
  const t = wordsFor(product);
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
      onError: (error) => setProblem(product.failure(error).message),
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
  const t = wordsFor(app.product);
  return (
    <ActionScreen>
      <NameForm
        product={app.product}
        session={app.session}
        changeName={app.changeName}
        detail={app.nameDetail}
        submit={t("displayName.save")}
        onSaved={() => router.back()}
      />
    </ActionScreen>
  );
}
