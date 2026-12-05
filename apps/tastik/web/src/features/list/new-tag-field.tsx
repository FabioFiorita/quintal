import { useCreateTag, useNewId } from "@tastik/client";
import { createTagSchema } from "@tastik/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { Button } from "@quintal/ui/shadcn/button";
import { Input } from "@quintal/ui/shadcn/input";
import { IconButton } from "../../ui/icon-button.tsx";
import { CheckIcon, XIcon } from "../../ui/icons.ts";
import { saveFailure } from "../saving.ts";

export function NewTagField({
  listId,
  onCreated,
  onCancel,
}: {
  listId: string;
  onCreated?: (tagId: string) => void;
  onCancel?: () => void;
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
    onCancel?.();
  }

  return (
    <div className="grid gap-2">
      <div className={onCancel ? "flex items-center gap-1" : "flex flex-wrap gap-2"}>
        <Input
          value={name}
          onChange={(event) => {
            setInvalid(false);
            setName(event.currentTarget.value);
          }}
          ref={onCancel ? (element: HTMLInputElement | null) => element?.focus() : undefined}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            } else if (event.key === "Escape" && onCancel) {
              event.preventDefault();
              event.stopPropagation();
              onCancel();
            }
          }}
          aria-label={t("tags.new")}
          aria-invalid={invalid || undefined}
          placeholder={t("tags.new")}
          autoComplete="off"
          className={onCancel ? "min-w-0 flex-1" : "w-40 flex-1"}
        />
        {onCancel ? (
          <>
            <IconButton label={t("tags.add")} onClick={add}>
              <CheckIcon />
            </IconButton>
            <IconButton
              label={t("tags.cancelNew")}
              className="text-muted-foreground"
              onClick={onCancel}
            >
              <XIcon />
            </IconButton>
          </>
        ) : (
          <Button type="button" variant="outline" onClick={add}>
            {t("tags.add")}
          </Button>
        )}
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
