import { useList, useUpdateList } from "@tastik/client";
import type { ListDetail } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Button, FormScreen, Loading, Text, useLanguage } from "../../ui/index.ts";
import { ListFields, useListFields } from "../lists/list-fields.tsx";
import { changeProblem, validName } from "../lists/problems.ts";

export function EditListScreen({ listId }: { listId: string }) {
  const { t } = useLanguage();
  const list = useList(listId);
  if (!list.data) return <Loading label={t("editList.title")} />;
  return <EditListForm list={list.data} />;
}

function EditListForm({ list }: { list: ListDetail }) {
  const { t } = useLanguage();
  const router = useRouter();
  const updateList = useUpdateList();
  const fields = useListFields(list);
  const [nameProblem, setNameProblem] = useState<string>();
  const [saveProblem, setSaveProblem] = useState<string>();

  function save() {
    const valid = validName(fields.name);
    if (!valid) {
      setNameProblem(t("lists.invalidName"));
      return;
    }
    setNameProblem(undefined);
    setSaveProblem(undefined);
    const { kind, icon, color, hideCheckboxes, showTotal } = fields;
    updateList.mutate(
      {
        listId: list.id,
        changes: { name: valid, kind, icon, color, hideCheckboxes, showTotal },
      },
      {
        onSuccess: () => router.back(),
        onError: (error) => setSaveProblem(changeProblem(t, error)),
      },
    );
  }

  return (
    <FormScreen>
      <ListFields
        fields={fields}
        nameProblem={nameProblem}
        kindNote={
          fields.kind === list.kind ? t(`lists.kindHint.${fields.kind}`) : t("editList.kindChange")
        }
      />
      <Button label={t("list.save")} onPress={save} disabled={updateList.isPending} />
      {saveProblem ? <Text variant="error">{saveProblem}</Text> : null}
    </FormScreen>
  );
}
