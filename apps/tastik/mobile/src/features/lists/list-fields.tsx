import { listDraft, showsTotal, useV4ActiveLists, type ListDraft } from "@tastik/client";
import { listKinds, listSettingsFor, type ListDetail } from "@tastik/contracts";
import { useState } from "react";
import { Choice, SwitchRow, Text, TextField, useLanguage } from "../../ui/index.ts";
import { ListMarkFields } from "./mark-fields.tsx";
import { validName } from "./problems.ts";

export function useListFields(list?: ListDetail) {
  const free = useV4ActiveLists().data;
  const [draft, setDraft] = useState(() => listDraft(list));
  const [invalidName, setInvalidName] = useState(false);
  return {
    free: Boolean(free && list?.role !== "editor"),
    draft,
    invalidName,
    change: (changes: Partial<ListDraft>) => {
      setDraft((current) => ({ ...current, ...changes }));
      if (changes.name !== undefined && validName(changes.name)) setInvalidName(false);
    },
    checked<Fields>(read: { readonly success: boolean; readonly data?: Fields }) {
      setInvalidName(!read.success);
      return read.data;
    },
  };
}

export type ListFieldsState = ReturnType<typeof useListFields>;

export function ListFields({
  fields,
  nameProblem,
  namePlaceholder,
  kindNote,
}: {
  fields: ListFieldsState;
  nameProblem?: string;
  namePlaceholder?: string;
  kindNote: string;
}) {
  const { t } = useLanguage();
  const { draft, change } = fields;
  const applies = listSettingsFor(draft.kind);
  return (
    <>
      <TextField
        label={t("lists.name")}
        value={draft.name}
        onChange={(name) => change({ name })}
        placeholder={namePlaceholder}
        error={fields.invalidName ? t("lists.invalidName") : nameProblem}
      />
      <Text variant="label">{t("try.kinds")}</Text>
      <Choice
        label={t("try.kinds")}
        value={draft.kind}
        onChange={(kind) => change({ kind })}
        options={listKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
      />
      <Text variant="quiet">{kindNote}</Text>
      {fields.free ? null : (
        <ListMarkFields
          icon={draft.icon}
          color={draft.color}
          onIconChange={(icon) => change({ icon })}
          onColorChange={(color) => change({ color })}
        />
      )}
      {applies.hideCheckboxes ? (
        <SwitchRow
          label={t("editList.hideCheckboxes")}
          value={draft.hideCheckboxes}
          onChange={(hideCheckboxes) => change({ hideCheckboxes })}
        />
      ) : null}
      {applies.showTotal ? (
        <SwitchRow
          label={t("editList.showTotal")}
          value={showsTotal(draft)}
          onChange={(showTotal) => change({ showTotal })}
        />
      ) : null}
    </>
  );
}
