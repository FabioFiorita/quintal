import { listChangesFrom, showsTotal, useList, useUpdateList } from "@tastik/client";
import type { ListDetail } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActionScreen,
  MainAction,
  useChanged,
  useDiscardChanges,
  useLanguage,
  useSaveForm,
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
  const form = useSaveForm({ problemText: (error) => changeProblem(t, error) });
  const { draft } = fields;
  const changed = useChanged({ ...draft, showTotal: showsTotal(draft) });
  const allowLeaving = useDiscardChanges(changed && !updateList.isPending);

  function close() {
    allowLeaving();
    router.back();
  }

  function save() {
    const changes = fields.checked(listChangesFrom(original, draft));
    if (!changes) return form.invalid();
    if (Object.keys(changes).length === 0) return close();
    form.save(updateList, { listId: list.id, changes }, close);
  }

  return (
    <ActionScreen failedSaves={form.failedSaves}>
      <ListFields
        fields={fields}
        kindNote={
          draft.kind === list.kind ? t(`lists.kindHint.${draft.kind}`) : t("editList.kindChange")
        }
      />
      <MainAction
        label={t("list.save")}
        onPress={save}
        loading={updateList.isPending}
        problem={form.problem}
      />
    </ActionScreen>
  );
}
