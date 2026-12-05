import { useUpdateList } from "@tastik/client";
import { updateListSchema, type ListDetail } from "@tastik/contracts";
import { useState, type FormEvent } from "react";
import { useLanguage } from "../../language.tsx";
import { Button } from "@quintal/ui/shadcn/button";
import { Input } from "@quintal/ui/shadcn/input";

export function ListTitle({
  list,
  renaming,
  onRenamingChange,
}: {
  list: ListDetail;
  renaming: boolean;
  onRenamingChange: (renaming: boolean) => void;
}) {
  if (renaming) return <RenameForm list={list} onDone={() => onRenamingChange(false)} />;
  return (
    <h1 className="truncate font-heading text-lg font-semibold" title={list.name}>
      {list.name}
    </h1>
  );
}

function RenameForm({ list, onDone }: { list: ListDetail; onDone: () => void }) {
  const { t } = useLanguage();
  const rename = useUpdateList();
  const [draft, setDraft] = useState(list.name);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = updateListSchema.safeParse({ name: draft });
    if (!parsed.success) return;
    rename.mutate({ listId: list.id, changes: parsed.data }, { onSuccess: onDone });
  }

  return (
    <form noValidate onSubmit={submit} className="flex min-w-0 flex-1 items-center gap-1.5">
      <Input
        ref={(element: HTMLInputElement | null) => element?.select()}
        value={draft}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") onDone();
        }}
        aria-label={t("lists.name")}
        autoComplete="off"
        className="h-8 min-w-0 flex-1 rounded-sm font-heading text-base font-semibold"
      />
      <Button size="sm" type="submit" disabled={rename.isPending}>
        {t("list.save")}
      </Button>
      <Button size="sm" variant="ghost" type="button" onClick={onDone}>
        {t("list.cancel")}
      </Button>
    </form>
  );
}
