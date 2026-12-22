import { useCreateTag, useNewId } from "@tastik/client";
import { createTagSchema } from "@tastik/contracts";
import { useForm, useSelector } from "@tanstack/react-form";
import { useState, type ReactNode } from "react";
import { useLanguage } from "../../language.tsx";
import { FieldError } from "@quintal/ui/shadcn/field";
import { Input } from "@quintal/ui/shadcn/input";
import { Button, hasError, IconButton } from "@quintal/ui/web";
import { CheckIcon, PlusIcon, XIcon } from "../../ui/icons.ts";
import { saveFailure } from "../saving.ts";

const focus = (element: HTMLElement | null) => element?.focus();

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
  const [entry, setEntry] = useState<"unopened" | "open" | "closed">("unopened");
  const collapsible = picker !== undefined;
  const typing = !collapsible || entry === "open";
  const form = useForm({
    defaultValues: { name: "" },
    validators: { onSubmit: newTagSchema },
    onSubmit: ({ value, formApi }) => {
      const tag = { id: newId(), name: value.name };
      creation.mutate(
        { listId, tag },
        {
          onError: () => {
            onFailed?.(tag.id);
            formApi.setFieldValue("name", value.name);
            setEntry("open");
          },
        },
      );
      onCreated?.(tag.id);
      if (collapsible) close();
      else formApi.reset();
    },
  });
  const invalid = useSelector(form.store, (state) => hasError(state.fieldMeta.name));

  function open() {
    creation.reset();
    setEntry("open");
  }

  function cancel() {
    creation.reset();
    close();
  }

  function close() {
    form.reset();
    setEntry("closed");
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
                onChange={(event) => {
                  if (creation.isError) creation.reset();
                  field.handleChange(event.currentTarget.value);
                }}
                onBlur={field.handleBlur}
                ref={collapsible ? focus : undefined}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void form.handleSubmit();
                  } else if (event.key === "Escape" && collapsible) {
                    event.preventDefault();
                    event.stopPropagation();
                    cancel();
                  }
                }}
                aria-label={t("tags.new")}
                aria-invalid={invalid || creation.isError || undefined}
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
                onClick={cancel}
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
            ref={entry === "closed" ? focus : undefined}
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
