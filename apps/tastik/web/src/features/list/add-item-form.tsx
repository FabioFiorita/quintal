import { useCreateItem, useNewId } from "@tastik/client";
import { createItemSchema, itemKinds, type ItemKind, type ListKind } from "@tastik/contracts";
import { useRef, useState, type FormEvent } from "react";
import { useLanguage } from "../../language.tsx";
import { RadioChoice } from "../../ui/radio-choice.tsx";
import { useShortcut } from "../../ui/shortcuts.ts";
import { Button } from "../../ui/shadcn/button.tsx";
import { Input } from "../../ui/shadcn/input.tsx";
import { saveFailure } from "../saving.ts";

export function AddItemForm({
  listId,
  listKind,
  tagId,
  onDetails,
}: {
  listId: string;
  listKind: ListKind;
  tagId: string | undefined;
  onDetails: () => void;
}) {
  const { t } = useLanguage();
  const creation = useCreateItem();
  const newId = useNewId();
  const [name, setName] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useShortcut("n", () => field.current?.focus());
  const [kind, setKind] = useState<ItemKind>("simple");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = createItemSchema.safeParse({
      id: newId(),
      name,
      tagId,
      ...(listKind === "multi" ? { kind } : {}),
    });
    if (!parsed.success) return;
    setName("");
    creation.mutate({ listId, item: parsed.data });
  }

  return (
    <form noValidate onSubmit={submit} className="grid gap-3 pt-1">
      {listKind === "multi" ? (
        <RadioChoice
          label={t("list.itemKind")}
          value={kind}
          options={itemKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
          onValueChange={setKind}
        />
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Input
          ref={field}
          aria-keyshortcuts="N"
          className="min-w-48 flex-1"
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
          placeholder={t("try.addPlaceholder")}
          aria-label={t("try.newItem")}
          autoComplete="off"
        />
        <Button type="submit">{t("try.add")}</Button>
        <Button type="button" variant="outline" onClick={onDetails}>
          {t("list.addDetails")}
        </Button>
      </div>
      {creation.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {t(saveFailure(creation.error))}
        </p>
      ) : null}
    </form>
  );
}
