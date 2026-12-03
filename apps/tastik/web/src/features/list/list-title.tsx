import { useDeleteList, useUpdateList } from "@tastik/client";
import { updateListSchema, type ListDetail } from "@tastik/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useLanguage } from "../../language.tsx";
import { Button } from "../../ui/button.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import { TextInput } from "../../ui/text-input.tsx";

export function ListTitle({ list }: { list: ListDetail }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const rename = useUpdateList();
  const removal = useDeleteList();
  const [draft, setDraft] = useState<string>();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = updateListSchema.safeParse({ name: draft });
    if (!parsed.success) return;
    rename.mutate(
      { listId: list.id, changes: parsed.data },
      { onSuccess: () => setDraft(undefined) },
    );
  }

  if (draft !== undefined) {
    return (
      <form noValidate onSubmit={submit} className="flex flex-wrap gap-2">
        <TextInput value={draft} onChange={setDraft} label={t("lists.name")} focusOnMount />
        <Button tone="solid" type="submit" disabled={rename.isPending}>
          {t("list.save")}
        </Button>
        <Button tone="quiet" type="button" onClick={() => setDraft(undefined)}>
          {t("list.cancel")}
        </Button>
      </form>
    );
  }

  return (
    <div className="grid gap-1">
      <h1 className="text-[32px] leading-tight font-bold tracking-[-0.02em] break-words">
        {list.name}
      </h1>
      <div className="-ml-3 flex flex-wrap items-center">
        <Button tone="quiet" type="button" onClick={() => setDraft(list.name)}>
          {t("list.rename")}
        </Button>
        <Confirm
          trigger={t("list.delete")}
          title={t("list.deleteTitle", { name: list.name })}
          description={t("list.deleteDetail")}
          confirm={t("list.deleteConfirm")}
          cancel={t("list.cancel")}
          onConfirm={async () => {
            const deleted = await removal.mutateAsync(list.id).then(
              () => true,
              () => false,
            );
            if (deleted) await navigate({ to: "/" });
          }}
        />
      </div>
    </div>
  );
}
