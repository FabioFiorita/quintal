import { useList, useUpdateList } from "@tastik/client";
import type { ListDetail } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActionScreen, Loading, MainAction, Text, useLanguage } from "../../ui/index.ts";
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
  const [failedSaves, setFailedSaves] = useState(0);

  function save() {
    const valid = validName(fields.name);
    if (!valid) {
      setNameProblem(t("lists.invalidName"));
      setFailedSaves(failedSaves + 1);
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
        onError: (error) => {
          setSaveProblem(changeProblem(t, error));
          setFailedSaves(failedSaves + 1);
        },
      },
    );
  }

  return (
    <ActionScreen failedSaves={failedSaves}>
      <ListFields
        fields={fields}
        nameProblem={nameProblem}
        kindNote={
          fields.kind === list.kind ? t(`lists.kindHint.${fields.kind}`) : t("editList.kindChange")
        }
      />
      {saveProblem ? <Text variant="error">{saveProblem}</Text> : null}
      <MainAction label={t("list.save")} onPress={save} disabled={updateList.isPending} />
    </ActionScreen>
  );
}
