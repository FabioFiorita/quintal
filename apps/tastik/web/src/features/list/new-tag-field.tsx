import { useCreateTag, useNewId } from "@tastik/client";
import { createTagSchema } from "@tastik/contracts";
import { useRef, useState, type ReactNode } from "react";
import { useLanguage } from "../../language.tsx";
import { Button } from "@quintal/ui/shadcn/button";
import { Input } from "@quintal/ui/shadcn/input";
import { IconButton } from "@quintal/ui/web";
import { CheckIcon, PlusIcon, XIcon } from "../../ui/icons.ts";
import { saveFailure } from "../saving.ts";

export function NewTagField({
  listId,
  picker,
  onCreated,
  onFailed,
}: {
  listId: string;
  picker?: ReactNode;
  onCreated?: (tagId: string) => void;
  onFailed?: (tagId: string) => void;
}) {
  const { t } = useLanguage();
  const creation = useCreateTag();
  const newId = useNewId();
  const [name, setName] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [adding, setAdding] = useState(false);
  const returnFocus = useRef(false);
  const collapsible = picker !== undefined;
  const typing = !collapsible || adding;

  function open() {
    creation.reset();
    setAdding(true);
  }

  function close() {
    returnFocus.current = true;
    setInvalid(false);
    setName("");
    setAdding(false);
  }

  function add() {
    const parsed = createTagSchema.safeParse({ id: newId(), name });
    if (!parsed.success) {
      setInvalid(true);
      return;
    }
    const { id } = parsed.data;
    creation.mutate(
      { listId, tag: parsed.data },
      {
        onError: () => {
          onFailed?.(id);
          setName(name);
          setAdding(true);
        },
      },
    );
    onCreated?.(id);
    if (collapsible) close();
    else setName("");
  }

  return (
    <div className="grid gap-2">
      {typing ? (
        <div className={collapsible ? "flex items-center gap-1" : "flex flex-wrap gap-2"}>
          <Input
            value={name}
            onChange={(event) => {
              setInvalid(false);
              setName(event.currentTarget.value);
            }}
            ref={collapsible ? (element: HTMLInputElement | null) => element?.focus() : undefined}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                add();
              } else if (event.key === "Escape" && collapsible) {
                event.preventDefault();
                event.stopPropagation();
                close();
              }
            }}
            aria-label={t("tags.new")}
            aria-invalid={invalid || undefined}
            placeholder={t("tags.new")}
            autoComplete="off"
            className={collapsible ? "min-w-0 flex-1" : "w-40 flex-1"}
          />
          {collapsible ? (
            <>
              <IconButton label={t("tags.add")} onClick={add}>
                <CheckIcon />
              </IconButton>
              <IconButton
                label={t("tags.cancelNew")}
                className="text-muted-foreground"
                onClick={close}
              >
                <XIcon />
              </IconButton>
            </>
          ) : (
            <Button type="button" variant="outline" aria-label={t("tags.add")} onClick={add}>
              {t("try.add")}
            </Button>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-1">
          {picker}
          <IconButton
            ref={(element: HTMLButtonElement | null) => {
              if (element === null || !returnFocus.current) return;
              returnFocus.current = false;
              element.focus();
            }}
            label={t("tags.new")}
            className="text-muted-foreground"
            onClick={open}
          >
            <PlusIcon />
          </IconButton>
        </div>
      )}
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
