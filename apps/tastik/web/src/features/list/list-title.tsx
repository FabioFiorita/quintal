import { useDeleteList, useUpdateList } from "@tastik/client";
import { updateListSchema, type ListDetail } from "@tastik/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useLanguage } from "../../language.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import { ListSettings } from "./list-settings.tsx";
import { ManageTags } from "./manage-tags.tsx";
import { Members } from "../sharing/members.tsx";
import { Button } from "../../ui/shadcn/button.tsx";
import { Input } from "../../ui/shadcn/input.tsx";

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
        <Input
          ref={(element: HTMLInputElement | null) => element?.focus()}
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          aria-label={t("lists.name")}
          autoComplete="off"
          className="flex-1"
        />
        <Button type="submit" disabled={rename.isPending}>
          {t("list.save")}
        </Button>
        <Button variant="ghost" type="button" onClick={() => setDraft(undefined)}>
          {t("list.cancel")}
        </Button>
      </form>
    );
  }

  return (
    <div className="grid gap-1">
      <h1 className="font-heading text-3xl font-semibold tracking-tight break-words">
        {list.name}
      </h1>
      <div className="-ml-3 flex flex-wrap items-center">
        {list.role === "owner" ? (
          <>
            <Button variant="ghost" type="button" onClick={() => setDraft(list.name)}>
              {t("list.rename")}
            </Button>
            <ListSettings list={list} />
          </>
        ) : null}
        <ManageTags list={list} />
        <Members list={list} />
        {list.role === "owner" ? (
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
        ) : null}
      </div>
    </div>
  );
}
