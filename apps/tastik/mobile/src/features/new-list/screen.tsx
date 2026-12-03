import { useCreateList, useNewId } from "@tastik/client";
import { listKinds, type ListKind } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.tsx";
import { Button, Choice, FormScreen, Text, TextField, useLanguage } from "../../ui/index.ts";
import { problemMessage, validName } from "../lists/problems.ts";

export function NewListScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const { analytics } = useIntegrations();
  const createList = useCreateList();
  const newId = useNewId();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ListKind>("simple");
  const [problem, setProblem] = useState<string>();

  function create() {
    const valid = validName(name);
    if (!valid) {
      setProblem(t("lists.invalidName"));
      return;
    }
    setProblem(undefined);
    createList.mutate(
      { id: newId(), name: valid, kind },
      {
        onSuccess: (list) => {
          analytics.listCreated(list.kind);
          router.replace(`/lists/${list.id}`);
        },
        onError: (error) => setProblem(problemMessage(t, error)),
      },
    );
  }

  return (
    <FormScreen>
      <TextField
        label={t("lists.name")}
        value={name}
        onChange={setName}
        placeholder={t("lists.namePlaceholder")}
        onSubmit={create}
        error={problem}
        autoFocus
      />
      <Text variant="label">{t("try.kinds")}</Text>
      <Choice
        label={t("try.kinds")}
        value={kind}
        onChange={setKind}
        options={listKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
      />
      <Text variant="quiet">{t(`lists.kindHint.${kind}`)}</Text>
      <Button label={t("lists.create")} onPress={create} disabled={createList.isPending} />
    </FormScreen>
  );
}
