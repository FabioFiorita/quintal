import { listEdits, useList, useUpdateList } from "@tastik/client";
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
  const [original] = useState(list);
  const fields = useListFields(original);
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
    const changes = listEdits(original, {
      name: valid,
      kind,
      icon,
      color,
      hideCheckboxes,
      showTotal,
    });
    if (Object.values(changes).every((change) => change === undefined)) {
      router.back();
      return;
    }
    updateList.mutate(
      {
        listId: list.id,
        changes,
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
      <MainAction label={t("list.save")} onPress={save} loading={updateList.isPending} />
    </ActionScreen>
  );
}
