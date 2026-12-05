import { useDeleteItem, useDuplicateItem, useNewId } from "@tastik/client";
import type { Item } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import {
  ClipboardCopyIcon,
  CopyIcon,
  EllipsisIcon,
  PencilIcon,
  Trash2Icon,
} from "../../ui/icons.ts";
import { Button } from "@quintal/ui/shadcn/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../ui/menu.tsx";

function valueOf(item: Item) {
  if (item.kind === "stepper") return item.count;
  if (item.kind === "calculator") return item.amount;
  return undefined;
}

export function ItemMenu({
  item,
  hasFiles,
  onEdit,
}: {
  item: Item;
  hasFiles: boolean;
  onEdit: () => void;
}) {
  const { t, locale } = useLanguage();
  const duplication = useDuplicateItem();
  const removal = useDeleteItem();
  const newId = useNewId();
  const [leavingFiles, setLeavingFiles] = useState(false);
  const value = valueOf(item);
  const copy = (text: string) => void navigator.clipboard.writeText(text).catch(() => undefined);
  const duplicate = () =>
    duplication.mutateAsync({ listId: item.listId, itemId: item.id, copy: { id: newId() } });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 aria-expanded:opacity-100 pointer-coarse:opacity-100"
              aria-label={t("item.menuFor", { name: item.name })}
            />
          }
        >
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-44">
          <DropdownMenuItem onSelect={onEdit}>
            <PencilIcon />
            {t("item.edit")}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() =>
              hasFiles ? setLeavingFiles(true) : void duplicate().catch(() => undefined)
            }
          >
            <CopyIcon />
            {t("item.duplicate")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => copy(item.name)}>
            <ClipboardCopyIcon />
            {t("item.copyName")}
          </DropdownMenuItem>
          {item.notes === "" ? null : (
            <DropdownMenuItem onSelect={() => copy(item.notes)}>
              {t("item.copyNotes")}
            </DropdownMenuItem>
          )}
          {item.url === null ? null : (
            <DropdownMenuItem onSelect={() => copy(item.url ?? "")}>
              {t("item.copyLink")}
            </DropdownMenuItem>
          )}
          {value === undefined ? null : (
            <DropdownMenuItem onSelect={() => copy(numbers(locale)(value))}>
              {t("item.copyValue")}
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => removal.mutate({ listId: item.listId, itemId: item.id })}
          >
            <Trash2Icon />
            {t("item.delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Confirm
        open={leavingFiles}
        onOpenChange={setLeavingFiles}
        title={t("item.duplicateWithoutFilesTitle", { name: item.name })}
        description={t("item.duplicateWithoutFilesDetail")}
        confirm={t("item.duplicate")}
        cancel={t("list.cancel")}
        destructive={false}
        onConfirm={() => duplicate().catch(() => undefined)}
      />
    </>
  );
}
