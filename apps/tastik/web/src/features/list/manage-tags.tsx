import { useDeleteTag, useRenameTag } from "@tastik/client";
import { renameTagSchema, type ListDetail, type Tag } from "@tastik/contracts";
import { useForm, useStore } from "@tanstack/react-form";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import { Button } from "@quintal/ui/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog.tsx";
import { FieldError } from "@quintal/ui/shadcn/field";
import { Input } from "@quintal/ui/shadcn/input";
import { fieldErrors, hasError } from "../../ui/form.ts";
import { saveFailure } from "../saving.ts";
import { NewTagField } from "./new-tag-field.tsx";

export function ManageTags({
  list,
  open,
  onOpenChange,
}: {
  list: ListDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useLanguage();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto" closeLabel={t("app.close")}>
        <DialogHeader>
          <DialogTitle>{t("tags.title")}</DialogTitle>
          <DialogDescription>{list.name}</DialogDescription>
        </DialogHeader>
        <NewTagField listId={list.id} />
        {list.tags.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("tags.empty")}</p>
        ) : (
          <ul className="grid">
            {list.tags.map((tag) => (
              <TagRow key={tag.id} listId={list.id} tag={tag} />
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}

function TagRow({ listId, tag }: { listId: string; tag: Tag }) {
  const { t } = useLanguage();
  const rename = useRenameTag();
  const removal = useDeleteTag();
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  return (
    <li className="grid gap-2 border-b py-2 last:border-b-0">
      {renaming ? (
        <RenameTag listId={listId} tag={tag} rename={rename} onDone={() => setRenaming(false)} />
      ) : (
        <div className="flex flex-wrap items-center gap-x-2">
          <span className="min-w-24 flex-1 truncate">{tag.name}</span>
          <div className="ml-auto flex">
            <Button
              variant="ghost"
              size="sm"
              type="button"
              aria-label={t("tags.renameTag", { name: tag.name })}
              onClick={() => {
                rename.reset();
                setRenaming(true);
              }}
            >
              {t("tags.rename")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              type="button"
              aria-label={t("tags.deleteTag", { name: tag.name })}
              onClick={() => setDeleting(true)}
            >
              {t("list.deleteConfirm")}
            </Button>
          </div>
        </div>
      )}
      <Confirm
        open={deleting}
        onOpenChange={setDeleting}
        title={t("tags.deleteTitle", { name: tag.name })}
        description={t("tags.deleteMessage")}
        confirm={t("list.deleteConfirm")}
        cancel={t("list.cancel")}
        onConfirm={() => removal.mutateAsync({ listId, tagId: tag.id }).catch(() => undefined)}
      />
    </li>
  );
}

function RenameTag({
  listId,
  tag,
  rename,
  onDone,
}: {
  listId: string;
  tag: Tag;
  rename: ReturnType<typeof useRenameTag>;
  onDone: () => void;
}) {
  const { t } = useLanguage();
  const form = useForm({
    defaultValues: { name: tag.name },
    validators: { onSubmit: ({ value }) => fieldErrors(renameTagSchema.safeParse(value)) },
    onSubmit: ({ value }) => {
      const parsed = renameTagSchema.safeParse(value);
      if (!parsed.success) return;
      rename.mutate({ listId, tagId: tag.id, name: parsed.data.name }, { onSuccess: onDone });
    },
  });
  const invalid = useStore(form.store, (state) => hasError(state.fieldMeta.name));

  return (
    <>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
        className="flex flex-wrap gap-2"
      >
        <form.Field name="name">
          {(field) => (
            <Input
              name={field.name}
              value={field.state.value}
              onChange={(event) => {
                rename.reset();
                field.handleChange(event.currentTarget.value);
              }}
              onBlur={field.handleBlur}
              aria-label={t("tags.name")}
              aria-invalid={invalid || rename.isError || undefined}
              autoComplete="off"
              className="w-40 flex-1"
            />
          )}
        </form.Field>
        <Button type="submit" size="sm" disabled={rename.isPending}>
          {t("list.save")}
        </Button>
        <Button variant="ghost" size="sm" type="button" onClick={onDone}>
          {t("list.cancel")}
        </Button>
      </form>
      {invalid ? (
        <FieldError>{t("lists.invalidName")}</FieldError>
      ) : rename.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {t(saveFailure(rename.error))}
        </p>
      ) : null}
    </>
  );
}
