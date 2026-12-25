import { listEdits, useList, useUpdateList } from "@tastik/client";
import type { ListDetail } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActionScreen,
  MainAction,
  useChanged,
  useDiscardChanges,
  useLanguage,
} from "../../ui/index.ts";
import { ListFields, useListFields } from "../lists/list-fields.tsx";
import { ListNotLoaded } from "../lists/list-not-loaded.tsx";
import { changeProblem } from "../lists/problems.ts";

export function EditListScreen({ listId }: { listId: string }) {
  const { t } = useLanguage();
  const list = useList(listId);
  if (!list.data) return <ListNotLoaded load={list} title={t("editList.title")} />;
  return <EditListForm list={list.data} />;
}

function EditListForm({ list }: { list: ListDetail }) {
  const { t } = useLanguage();
  const router = useRouter();
  const updateList = useUpdateList();
  const [original] = useState(list);
  const fields = useListFields(original);
  const [saveProblem, setSaveProblem] = useState<string>();
  const [failedSaves, setFailedSaves] = useState(0);
  const { name, kind, icon, color, hideCheckboxes, showTotal } = fields;
  const changed = useChanged({ name, kind, icon, color, hideCheckboxes, showTotal });
  const allowLeaving = useDiscardChanges(changed && !updateList.isPending);

  function close() {
    allowLeaving();
    router.back();
  }

  function save() {
    const valid = fields.validateName();
    if (!valid) {
      setFailedSaves(failedSaves + 1);
      return;
    }
    setSaveProblem(undefined);
    const changes = listEdits(original, {
      name: valid,
      kind,
      icon,
      color,
      hideCheckboxes,
      showTotal,
    });
    if (Object.values(changes).every((change) => change === undefined)) {
      close();
      return;
    }
    updateList.mutate(
      {
        listId: list.id,
        changes,
      },
      {
        onSuccess: close,
        onError: (error) => setSaveProblem(changeProblem(t, error)),
      },
    );
  }

  return (
    <ActionScreen failedSaves={failedSaves}>
      <ListFields
        fields={fields}
        kindNote={
          fields.kind === list.kind ? t(`lists.kindHint.${fields.kind}`) : t("editList.kindChange")
        }
      />
      <MainAction
        label={t("list.save")}
        onPress={save}
        loading={updateList.isPending}
        problem={saveProblem}
      />
    </ActionScreen>
  );
}
