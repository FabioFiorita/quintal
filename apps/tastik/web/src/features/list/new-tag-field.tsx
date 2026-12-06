import { useCreateTag, useNewId } from "@tastik/client";
import { createTagSchema } from "@tastik/contracts";
import { useForm, useStore } from "@tanstack/react-form";
import { useRef, useState, type ReactNode } from "react";
import { useLanguage } from "../../language.tsx";
import { Button } from "@quintal/ui/shadcn/button";
import { FieldError } from "@quintal/ui/shadcn/field";
import { Input } from "@quintal/ui/shadcn/input";
import { IconButton } from "@quintal/ui/web";
import { CheckIcon, PlusIcon, XIcon } from "../../ui/icons.ts";
import { fieldErrors, hasError } from "../../ui/form.ts";
import { saveFailure } from "../saving.ts";

const newTagSchema = createTagSchema.omit({ id: true });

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
  const [adding, setAdding] = useState(false);
  const returnFocus = useRef(false);
  const collapsible = picker !== undefined;
  const typing = !collapsible || adding;
  const form = useForm({
    defaultValues: { name: "" },
    validators: { onSubmit: ({ value }) => fieldErrors(newTagSchema.safeParse(value)) },
    onSubmit: ({ value, formApi }) => {
      const parsed = newTagSchema.safeParse(value);
      if (!parsed.success) return;
      const tag = { id: newId(), ...parsed.data };
      creation.mutate(
        { listId, tag },
        {
          onError: () => {
            onFailed?.(tag.id);
            formApi.setFieldValue("name", value.name);
            setAdding(true);
          },
        },
      );
      onCreated?.(tag.id);
      if (collapsible) close();
      else formApi.reset();
    },
  });
  const invalid = useStore(form.store, (state) => hasError(state.fieldMeta.name));

  function open() {
    creation.reset();
    setAdding(true);
  }

  function close() {
    returnFocus.current = true;
    form.reset();
    setAdding(false);
  }

  return (
    <div className="grid gap-2">
      {typing ? (
        <div className={collapsible ? "flex items-center gap-1" : "flex flex-wrap gap-2"}>
          <form.Field name="name">
            {(field) => (
              <Input
                name={field.name}
                value={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                onBlur={field.handleBlur}
                ref={
                  collapsible ? (element: HTMLInputElement | null) => element?.focus() : undefined
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void form.handleSubmit();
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
            )}
          </form.Field>
          {collapsible ? (
            <>
              <IconButton label={t("tags.add")} onClick={() => void form.handleSubmit()}>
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
            <Button
              type="button"
              variant="outline"
              aria-label={t("tags.add")}
              onClick={() => void form.handleSubmit()}
            >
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
        <FieldError>{t("lists.invalidName")}</FieldError>
      ) : creation.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {t(saveFailure(creation.error))}
        </p>
      ) : null}
    </div>
  );
}
