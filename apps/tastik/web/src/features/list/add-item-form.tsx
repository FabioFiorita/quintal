import { useCreateItem, useNewId } from "@tastik/client";
import { createItemSchema, itemKinds, type ItemKind, type ListKind } from "@tastik/contracts";
import { useState, type FormEvent } from "react";
import { useLanguage } from "../../language.tsx";
import { Button } from "../../ui/button.tsx";
import { SegmentedControl } from "../../ui/segmented-control.tsx";
import { TextInput } from "../../ui/text-input.tsx";
import { saveFailure } from "../saving.ts";

export function AddItemForm({ listId, listKind }: { listId: string; listKind: ListKind }) {
  const { t } = useLanguage();
  const creation = useCreateItem();
  const newId = useNewId();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ItemKind>("simple");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = createItemSchema.safeParse({
      id: newId(),
      name,
      ...(listKind === "multi" ? { kind } : {}),
    });
    if (!parsed.success) return;
    setName("");
    creation.mutate({ listId, item: parsed.data });
  }

  return (
    <form noValidate onSubmit={submit} className="grid gap-2 pt-1">
      {listKind === "multi" ? (
        <SegmentedControl
          label={t("list.itemKind")}
          value={kind}
          options={itemKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
          onValueChange={setKind}
        />
      ) : null}
      <div className="flex gap-2">
        <TextInput
          value={name}
          onChange={setName}
          placeholder={t("try.addPlaceholder")}
          label={t("try.newItem")}
        />
        <Button tone="solid" type="submit">
          {t("try.add")}
        </Button>
      </div>
      {creation.isError ? (
        <p role="alert" className="text-[15px] text-accent">
          {t(saveFailure(creation.error))}
        </p>
      ) : null}
    </form>
  );
}
