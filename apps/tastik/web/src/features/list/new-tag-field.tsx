import { useCreateTag, useNewId } from "@tastik/client";
import { createTagSchema } from "@tastik/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { Button } from "../../ui/shadcn/button.tsx";
import { Input } from "../../ui/shadcn/input.tsx";
import { saveFailure } from "../saving.ts";

export function NewTagField({
  listId,
  onCreated,
}: {
  listId: string;
  onCreated?: (tagId: string) => void;
}) {
  const { t } = useLanguage();
  const creation = useCreateTag();
  const newId = useNewId();
  const [name, setName] = useState("");
  const [invalid, setInvalid] = useState(false);

  function add() {
    const parsed = createTagSchema.safeParse({ id: newId(), name });
    if (!parsed.success) {
      setInvalid(true);
      return;
    }
    creation.mutate({ listId, tag: parsed.data });
    onCreated?.(parsed.data.id);
    setName("");
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <Input
          value={name}
          onChange={(event) => {
            setInvalid(false);
            setName(event.currentTarget.value);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            add();
          }}
          aria-label={t("tags.new")}
          aria-invalid={invalid || undefined}
          placeholder={t("tags.new")}
          autoComplete="off"
          className="w-40 flex-1"
        />
        <Button type="button" variant="outline" onClick={add}>
          {t("tags.add")}
        </Button>
      </div>
      {invalid ? (
        <p role="alert" className="text-sm text-destructive">
          {t("lists.invalidName")}
        </p>
      ) : creation.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {t(saveFailure(creation.error))}
        </p>
      ) : null}
    </div>
  );
}
