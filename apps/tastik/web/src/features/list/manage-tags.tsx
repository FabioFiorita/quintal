import { useDeleteTag, useRenameTag } from "@tastik/client";
import { renameTagSchema, type ListDetail, type Tag } from "@tastik/contracts";
import { useState, type FormEvent } from "react";
import { useLanguage } from "../../language.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import { Button } from "@quintal/ui/shadcn/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog.tsx";
import { Input } from "@quintal/ui/shadcn/input";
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
        <DialogFooter>
          <DialogClose render={<Button />}>{t("app.close")}</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TagRow({ listId, tag }: { listId: string; tag: Tag }) {
  const { t } = useLanguage();
  const rename = useRenameTag();
  const removal = useDeleteTag();
  const [draft, setDraft] = useState<string>();
  const [invalid, setInvalid] = useState(false);
  const [deleting, setDeleting] = useState(false);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = renameTagSchema.safeParse({ name: draft });
    if (!parsed.success) {
      setInvalid(true);
      return;
    }
    rename.mutate(
      { listId, tagId: tag.id, name: parsed.data.name },
      { onSuccess: () => setDraft(undefined) },
    );
  }

  return (
    <li className="grid gap-2 border-b py-2 last:border-b-0">
      {draft === undefined ? (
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
                setDraft(tag.name);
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
              {t("tags.delete")}
            </Button>
          </div>
        </div>
      ) : (
        <form noValidate onSubmit={save} className="flex flex-wrap gap-2">
          <Input
            value={draft}
            onChange={(event) => {
              setInvalid(false);
              rename.reset();
              setDraft(event.currentTarget.value);
            }}
            aria-label={t("tags.name")}
            aria-invalid={invalid || rename.isError || undefined}
            autoComplete="off"
            className="w-40 flex-1"
          />
          <Button type="submit" size="sm" disabled={rename.isPending}>
            {t("list.save")}
          </Button>
          <Button variant="ghost" size="sm" type="button" onClick={() => setDraft(undefined)}>
            {t("list.cancel")}
          </Button>
        </form>
      )}
      {invalid ? (
        <p role="alert" className="text-sm text-destructive">
          {t("lists.invalidName")}
        </p>
      ) : rename.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {t(saveFailure(rename.error))}
        </p>
      ) : null}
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
