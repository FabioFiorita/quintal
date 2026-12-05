import { useBulkItems, useDuplicateItem, useNewId } from "@tastik/client";
import type { Item, ListDetail } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import { Button } from "../../ui/shadcn/button.tsx";
import { Checkbox } from "../../ui/shadcn/checkbox.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../ui/shadcn/dropdown-menu.tsx";

export function SelectionBar({
  list,
  pool,
  selected,
  onSelectedChange,
  onFinish,
}: {
  list: ListDetail;
  pool: readonly Item[];
  selected: readonly string[];
  onSelectedChange: (ids: string[]) => void;
  onFinish: () => void;
}) {
  const { t, locale } = useLanguage();
  const bulk = useBulkItems();
  const duplication = useDuplicateItem();
  const newId = useNewId();
  const [deleting, setDeleting] = useState(false);
  const [leavingFiles, setLeavingFiles] = useState(false);
  const count = numbers(locale)(selected.length);
  const none = selected.length === 0;
  const itemIds = [...selected];
  const act = (change: Parameters<typeof bulk.mutate>[0]["change"]) =>
    bulk.mutate({ listId: list.id, change });
  const hasFiles = list.attachments.some((attachment) => selected.includes(attachment.itemId));
  const duplicate = () =>
    Promise.all(
      pool
        .filter((item) => selected.includes(item.id))
        .map((item) =>
          duplication
            .mutateAsync({ listId: list.id, itemId: item.id, copy: { id: newId() } })
            .catch(() => undefined),
        ),
    );

  const selectAll = (
    <Button
      variant="ghost"
      size="sm"
      type="button"
      onClick={() => onSelectedChange(pool.map((item) => item.id))}
    >
      {t("bulk.selectAll")}
    </Button>
  );

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <p aria-live="polite" className="font-medium">
          {t("bulk.count", { selected: count })}
        </p>
        <div className="hidden sm:contents">{selectAll}</div>
        <Button size="sm" type="button" className="ml-auto" onClick={onFinish}>
          {t("bulk.finish")}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="contents sm:hidden">{selectAll}</div>
        <Button
          variant="outline"
          size="sm"
          type="button"
          disabled={none}
          onClick={() => act({ action: "complete", itemIds })}
        >
          {t("bulk.complete")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          type="button"
          disabled={none}
          onClick={() => act({ action: "reopen", itemIds })}
        >
          {t("bulk.reopen")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          type="button"
          disabled={none}
          onClick={() => (hasFiles ? setLeavingFiles(true) : void duplicate())}
        >
          {t("item.duplicate")}
        </Button>
        {list.tags.length === 0 ? null : (
          <DropdownMenu>
            <DropdownMenuTrigger
              disabled={none}
              render={<Button variant="outline" size="sm" type="button" />}
            >
              {t("editItem.tag")}
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-auto">
              {list.tags.map((tag) => (
                <DropdownMenuItem
                  key={tag.id}
                  onSelect={() => act({ action: "tag", itemIds, tagId: tag.id })}
                >
                  {tag.name}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => act({ action: "tag", itemIds, tagId: null })}>
                {t("bulk.clearTag")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <Button
          variant="destructive"
          size="sm"
          type="button"
          disabled={none}
          onClick={() => setDeleting(true)}
        >
          {t("item.delete")}
        </Button>
      </div>
      <Confirm
        open={deleting}
        onOpenChange={setDeleting}
        title={t("bulk.deleteTitle")}
        description={t("bulk.deleteDetail", { selected: count })}
        confirm={t("item.delete")}
        cancel={t("list.cancel")}
        onConfirm={() =>
          bulk
            .mutateAsync({ listId: list.id, change: { action: "delete", itemIds } })
            .then(() => onSelectedChange([]))
            .catch(() => undefined)
        }
      />
      <Confirm
        open={leavingFiles}
        onOpenChange={setLeavingFiles}
        title={t("bulk.duplicateWithoutFilesTitle")}
        description={t("bulk.duplicateWithoutFilesDetail")}
        confirm={t("item.duplicate")}
        cancel={t("list.cancel")}
        destructive={false}
        onConfirm={duplicate}
      />
    </div>
  );
}

export function SelectableRow({
  item,
  selected,
  onToggle,
}: {
  item: Item;
  selected: boolean;
  onToggle: () => void;
}) {
  const { t } = useLanguage();
  const done = item.kind === "kanban" ? item.stage === "done" : item.done;

  return (
    <li className="border-b last:border-b-0">
      <label className="flex min-h-14 cursor-pointer items-center gap-3 py-1.5">
        <Checkbox
          className="size-5"
          checked={selected}
          onCheckedChange={onToggle}
          aria-label={t("bulk.selectItem", { name: item.name })}
        />
        <span className={done ? "truncate text-muted-foreground line-through" : "truncate"}>
          {item.name}
        </span>
        {item.kind === "kanban" ? (
          <span className="ml-auto text-sm text-muted-foreground">
            {t(`try.stage.${item.stage}`)}
          </span>
        ) : null}
      </label>
    </li>
  );
}
