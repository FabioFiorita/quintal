import { useDuplicateItem, useNewId } from "@tastik/client";
import { costOf, type Item } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { Fragment, useState, type ComponentProps, type ReactNode } from "react";
import { useLanguage } from "../../language.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import { useCoarsePointer } from "../../ui/hooks/media-query.ts";
import {
  ClipboardCopyIcon,
  CopyIcon,
  EllipsisIcon,
  PencilIcon,
  SparklesIcon,
  Trash2Icon,
} from "../../ui/icons.ts";
import { IconButton } from "@quintal/ui/web";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../ui/menu.tsx";

import { useOrganize } from "../organize/organize.tsx";
import { useDeleteWithUndo } from "./undo.tsx";

interface ItemAction {
  readonly key: string;
  readonly label: string;
  readonly icon: ReactNode;
  readonly destructive?: boolean;
  readonly onSelect: () => void;
}

export interface ItemActions {
  readonly item: Item;
  readonly groups: readonly (readonly ItemAction[])[];
  readonly dialogs: ReactNode;
}

function valueOf(item: Item) {
  if (item.kind === "stepper") return item.count;
  if (item.kind === "calculator") return costOf(item);
  return undefined;
}

export function useItemActions({
  item,
  hasFiles,
  onEdit,
}: {
  item: Item;
  hasFiles: boolean;
  onEdit: () => void;
}): ItemActions {
  const { t, locale } = useLanguage();
  const duplication = useDuplicateItem();
  const remove = useDeleteWithUndo(item.listId);
  const newId = useNewId();
  const organize = useOrganize().open;
  const [leavingFiles, setLeavingFiles] = useState(false);
  const value = valueOf(item);
  const copy = (text: string) => void navigator.clipboard.writeText(text).catch(() => undefined);
  const duplicate = () =>
    duplication.mutateAsync({ listId: item.listId, itemId: item.id, copy: { id: newId() } });

  const copies: ItemAction[] = [
    {
      key: "copyName",
      label: t("item.copyName"),
      icon: <ClipboardCopyIcon />,
      onSelect: () => copy(item.name),
    },
  ];
  if (item.notes !== "") {
    copies.push({
      key: "copyNotes",
      label: t("item.copyNotes"),
      icon: <ClipboardCopyIcon />,
      onSelect: () => copy(item.notes),
    });
  }
  if (item.url !== null) {
    const url = item.url;
    copies.push({
      key: "copyLink",
      label: t("item.copyLink"),
      icon: <ClipboardCopyIcon />,
      onSelect: () => copy(url),
    });
  }
  if (value !== undefined) {
    copies.push({
      key: "copyValue",
      label: t("item.copyValue"),
      icon: <ClipboardCopyIcon />,
      onSelect: () =>
        copy(numbers(locale, item.kind === "calculator" ? "amount" : undefined)(value)),
    });
  }

  return {
    item,
    groups: [
      [
        { key: "edit", label: t("item.edit"), icon: <PencilIcon />, onSelect: onEdit },
        ...(organize
          ? [
              {
                key: "organize",
                label: t("capture.organize"),
                icon: <SparklesIcon />,
                onSelect: () => organize(item.id),
              },
            ]
          : []),
        {
          key: "duplicate",
          label: t("item.duplicate"),
          icon: <CopyIcon />,
          onSelect: () =>
            hasFiles ? setLeavingFiles(true) : void duplicate().catch(() => undefined),
        },
      ],
      copies,
      [
        {
          key: "delete",
          label: t("item.delete"),
          icon: <Trash2Icon />,
          destructive: true,
          onSelect: () => remove(item.id),
        },
      ],
    ],
    dialogs: (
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
    ),
  };
}

export function ItemMenu({ actions }: { actions: ItemActions }) {
  const { t } = useLanguage();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <IconButton
            label={t("item.menuFor", { name: actions.item.name })}
            className="text-muted-foreground opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 aria-expanded:opacity-100 pointer-coarse:opacity-100"
          />
        }
      >
        <EllipsisIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-44">
        {actions.groups.map((group, index) => (
          <Fragment key={group[0]?.key}>
            {index === 0 ? null : <DropdownMenuSeparator />}
            {group.map((action) => (
              <DropdownMenuItem
                key={action.key}
                variant={action.destructive ? "destructive" : "default"}
                onSelect={action.onSelect}
              >
                {action.icon}
                {action.label}
              </DropdownMenuItem>
            ))}
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ItemContextMenu({
  actions,
  row,
  children,
}: {
  actions: ItemActions;
  row: ComponentProps<typeof ContextMenuTrigger>["render"];
  children?: ReactNode;
}) {
  const coarsePointer = useCoarsePointer();
  return (
    <ContextMenu>
      <ContextMenuTrigger render={row} disabled={coarsePointer}>
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent className="w-auto min-w-44">
        {actions.groups.map((group, index) => (
          <Fragment key={group[0]?.key}>
            {index === 0 ? null : <ContextMenuSeparator />}
            {group.map((action) => (
              <ContextMenuItem
                key={action.key}
                variant={action.destructive ? "destructive" : "default"}
                onSelect={action.onSelect}
              >
                {action.icon}
                {action.label}
              </ContextMenuItem>
            ))}
          </Fragment>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  );
}
