import { useChangeName, useSession } from "@tastik/client";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import {
  Button,
  FormScreen,
  LinkRow,
  Sheet,
  Text,
  TextField,
  useLanguage,
} from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";

export function NameForm({ submit, onSaved }: { submit: string; onSaved: () => void }) {
  const { t } = useLanguage();
  const session = useSession();
  const changeName = useChangeName();
  const [name, setName] = useState(session.data?.account.name ?? "");
  const save = () => changeName.mutate({ name }, { onSuccess: onSaved });

  return (
    <View className="gap-3">
      <TextField
        label={t("displayName.label")}
        value={name}
        onChange={(value) => {
          setName(value);
          changeName.reset();
        }}
        onSubmit={save}
        error={
          changeName.isError ? problemMessage(t, changeName.error, "lists.saveFailure") : undefined
        }
      />
      <Text variant="quiet">{t("displayName.detail")}</Text>
      <Button label={submit} onPress={save} disabled={changeName.isPending} />
    </View>
  );
}

export function NameSheet({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Sheet open={open} title={t("displayName.title")} closeLabel={t("app.close")} onClose={onClose}>
      <View className="px-2">
        {open ? <NameForm submit={t("sharing.nameContinue")} onSaved={onSaved} /> : null}
      </View>
    </Sheet>
  );
}

export function NameRow() {
  const { t } = useLanguage();
  const router = useRouter();
  const name = useSession().data?.account.name ?? "";

  return (
    <LinkRow
      label={t("displayName.title")}
      value={name || undefined}
      detail={name ? undefined : t("displayName.none")}
      accessibilityLabel={t(name ? "displayName.change" : "displayName.add")}
      onPress={() => router.navigate("/account/display-name")}
    />
  );
}

export function NameScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  return (
    <FormScreen>
      <NameForm submit={t("list.save")} onSaved={() => router.back()} />
    </FormScreen>
  );
}
