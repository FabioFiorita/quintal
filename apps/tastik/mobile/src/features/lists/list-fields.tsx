import { useV4ActiveLists } from "@tastik/client";
import {
  listKinds,
  listSettingsFor,
  newListDefaults,
  type ListColor,
  type ListDetail,
  type ListIcon,
  type ListKind,
} from "@tastik/contracts";
import { useState } from "react";
import { Choice, SwitchRow, Text, TextField, useLanguage } from "../../ui/index.ts";
import { ListMarkFields } from "./mark-fields.tsx";
import { validName } from "./problems.ts";

export function useListFields(list?: ListDetail) {
  const free = useV4ActiveLists().data;
  const [name, setName] = useState(list?.name ?? "");
  const [invalidName, setInvalidName] = useState(false);
  const [kind, setKind] = useState<ListKind>(list?.kind ?? "simple");
  const [icon, setIcon] = useState<ListIcon>(list?.icon ?? newListDefaults.icon);
  const [color, setColor] = useState<ListColor>(list?.color ?? newListDefaults.color);
  const [hideCheckboxes, setHideCheckboxes] = useState(
    list?.hideCheckboxes ?? newListDefaults.hideCheckboxes,
  );
  const [chosenShowTotal, setShowTotal] = useState<boolean | null>(
    list && listSettingsFor(list.kind).showTotal ? list.showTotal : null,
  );
  const applies = listSettingsFor(kind);
  return {
    free: Boolean(free && list?.role !== "editor"),
    name,
    invalidName,
    setName: (value: string) => {
      setName(value);
      if (invalidName && validName(value)) setInvalidName(false);
    },
    validateName() {
      const valid = validName(name);
      setInvalidName(!valid);
      return valid;
    },
    kind,
    setKind,
    icon,
    setIcon,
    color,
    setColor,
    hideCheckboxes,
    setHideCheckboxes,
    showTotal: chosenShowTotal ?? applies.showsTotalWhenNew,
    setShowTotal,
    applies,
    newListSettings: {
      hideCheckboxes: applies.hideCheckboxes ? hideCheckboxes : undefined,
      showTotal: applies.showTotal ? (chosenShowTotal ?? undefined) : undefined,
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
  return (
    <>
      <TextField
        label={t("lists.name")}
        value={fields.name}
        onChange={fields.setName}
        placeholder={namePlaceholder}
        error={fields.invalidName ? t("lists.invalidName") : nameProblem}
      />
      <Text variant="label">{t("try.kinds")}</Text>
      <Choice
        label={t("try.kinds")}
        value={fields.kind}
        onChange={fields.setKind}
        options={listKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
      />
      <Text variant="quiet">{kindNote}</Text>
      {fields.free ? null : (
        <ListMarkFields
          icon={fields.icon}
          color={fields.color}
          onIconChange={fields.setIcon}
          onColorChange={fields.setColor}
        />
      )}
      {fields.applies.hideCheckboxes ? (
        <SwitchRow
          label={t("editList.hideCheckboxes")}
          value={fields.hideCheckboxes}
          onChange={fields.setHideCheckboxes}
        />
      ) : null}
      {fields.applies.showTotal ? (
        <SwitchRow
          label={t("editList.showTotal")}
          value={fields.showTotal}
          onChange={fields.setShowTotal}
        />
      ) : null}
    </>
  );
}
