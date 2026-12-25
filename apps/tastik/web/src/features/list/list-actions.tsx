import {
  copyName,
  listActionChanges,
  listActions,
  listAsMarkdown,
  useBulkItems,
  useDeleteOpenList,
  useDuplicateList,
  useNewId,
  type ListAction,
} from "@tastik/client";
import { type ListDetail } from "@tastik/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { LeaveList, Members } from "../sharing/members.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import {
  CopyIcon,
  EllipsisIcon,
  FileTextIcon,
  ListChecksIcon,
  ListRestartIcon,
  LogOutIcon,
  Settings2Icon,
  SparklesIcon,
  SquareCheckIcon,
  TagIcon,
  Trash2Icon,
  UserPlusIcon,
  UsersIcon,
} from "../../ui/icons.ts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../ui/menu.tsx";
import { IconButton } from "@quintal/ui/web";
import { useOrganize } from "../organize/organize.tsx";
import { ListDialog } from "../lists/list-dialog.tsx";
import { ManageTags } from "./manage-tags.tsx";

type Asking = ListAction | "deleteList" | "duplicateWithFiles";
type Editing = "settings" | "tags" | "members" | "leave";

const quiet = "text-muted-foreground aria-expanded:bg-muted aria-expanded:text-foreground";

export function ListActions({ list, onSelect }: { list: ListDetail; onSelect: () => void }) {
  const { t, locale } = useLanguage();
  const navigate = useNavigate();
  const bulk = useBulkItems();
  const remove = useDeleteOpenList(
    () => void navigate({ to: "/", replace: true, ignoreBlocker: true }),
  );
  const duplication = useDuplicateList();
  const newId = useNewId();
  const organize = useOrganize().open;
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState<{ action: Asking; open: boolean }>({
    action: "completeAll",
    open: false,
  });
  const [editing, setEditing] = useState<Editing | null>(null);
  const owner = list.role === "owner";
  const hasItems = list.items.length > 0;
  const actions = listActions(list.items);
  const ask = (action: Asking) => setAsking({ action, open: true });
  const shown = asking.action;
  const editingOpen = (dialog: Editing) => ({
    open: editing === dialog,
    onOpenChange: (open: boolean) => setEditing(open ? dialog : null),
  });

  const copyMarkdown = () => {
    navigator.clipboard
      .writeText(listAsMarkdown(list, t, locale))
      .then(() => setCopied(true))
      .catch(() => undefined);
  };

  async function duplicate() {
    const name = copyName(t, list.name);
    const copy = await duplication
      .mutateAsync({ listId: list.id, copy: { id: newId(), name } })
      .catch(() => undefined);
    if (copy) void navigate({ to: "/lists/$listId", params: { listId: copy.id } });
  }

  function deleteList() {
    remove(list.id);
    return Promise.resolve();
  }

  const confirmation =
    shown === "deleteList"
      ? {
          title: t("list.deleteTitle", { name: list.name }),
          description: t("list.deleteDetail"),
          confirm: t("list.deleteConfirm"),
          destructive: true,
          onConfirm: deleteList,
        }
      : shown === "duplicateWithFiles"
        ? {
            title: t("lists.duplicateWithFilesTitle", { name: list.name }),
            description: t("lists.duplicateWithFilesDetail"),
            confirm: t("editList.duplicate"),
            destructive: false,
            onConfirm: duplicate,
          }
        : {
            title: t(`bulk.${shown}Title`, { name: list.name }),
            description: t(`bulk.${shown}Detail`),
            confirm: t(`bulk.${shown}`),
            destructive: shown === "deleteCompleted",
            onConfirm: () =>
              bulk
                .mutateAsync({ listId: list.id, change: listActionChanges[shown] })
                .catch(() => undefined),
          };

  return (
    <>
      <IconButton
        label={t(owner ? "sharing.share" : "sharing.members")}
        className={quiet}
        onClick={() => setEditing("members")}
      >
        {owner ? <UserPlusIcon /> : <UsersIcon />}
      </IconButton>
      <DropdownMenu onOpenChange={(open) => (open ? setCopied(false) : undefined)}>
        <DropdownMenuTrigger render={<IconButton label={t("bulk.menu")} className={quiet} />}>
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-56">
          <DropdownMenuGroup>
            {owner ? (
              <DropdownMenuItem onSelect={() => setEditing("settings")}>
                <Settings2Icon />
                {t("editList.title")}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem onSelect={() => setEditing("tags")}>
              <TagIcon />
              {t("tags.manage")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setEditing("members")}>
              {owner ? <UserPlusIcon /> : <UsersIcon />}
              {t(owner ? "sharing.share" : "sharing.members")}
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            {hasItems && organize ? (
              <DropdownMenuItem onSelect={() => organize()}>
                <SparklesIcon />
                {t("organize.items")}
              </DropdownMenuItem>
            ) : null}
            {hasItems ? (
              <DropdownMenuItem onSelect={onSelect}>
                <SquareCheckIcon />
                {t("bulk.select")}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem closeOnSelect={false} onSelect={copyMarkdown}>
              <FileTextIcon />
              <span className="grid">
                <span className={`col-start-1 row-start-1 ${copied ? "invisible" : ""}`}>
                  {t("copyList.markdown")}
                </span>
                <span
                  aria-live="polite"
                  className={`col-start-1 row-start-1 ${copied ? "" : "invisible"}`}
                >
                  {t("copyList.copied")}
                </span>
              </span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                list.attachments.length > 0 ? ask("duplicateWithFiles") : void duplicate()
              }
            >
              <CopyIcon />
              {t("lists.duplicate")}
            </DropdownMenuItem>
          </DropdownMenuGroup>
          {hasItems ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem
                  disabled={!actions.includes("completeAll")}
                  onSelect={() => ask("completeAll")}
                >
                  <ListChecksIcon />
                  {t("bulk.completeAll")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={!actions.includes("reopenAll")}
                  onSelect={() => ask("reopenAll")}
                >
                  <ListRestartIcon />
                  {t("bulk.reopenAll")}
                </DropdownMenuItem>
                {actions.includes("reverseSigns") ? (
                  <DropdownMenuItem onSelect={() => ask("reverseSigns")}>
                    <span aria-hidden="true" className="w-4 text-center font-medium">
                      ±
                    </span>
                    {t("bulk.reverseSigns")}
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem
                  disabled={!actions.includes("deleteCompleted")}
                  onSelect={() => ask("deleteCompleted")}
                >
                  <Trash2Icon />
                  {t("bulk.deleteCompleted")}
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </>
          ) : null}
          <DropdownMenuSeparator />
          {owner ? (
            <DropdownMenuItem variant="destructive" onSelect={() => ask("deleteList")}>
              <Trash2Icon />
              {t("list.delete")}
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem variant="destructive" onSelect={() => setEditing("leave")}>
              <LogOutIcon />
              {t("sharing.leave")}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <Confirm
        open={asking.open}
        onOpenChange={(open) => setAsking({ action: shown, open })}
        title={confirmation.title}
        description={confirmation.description}
        confirm={confirmation.confirm}
        cancel={t("list.cancel")}
        destructive={confirmation.destructive}
        onConfirm={confirmation.onConfirm}
      />
      {owner ? <ListDialog list={list} {...editingOpen("settings")} /> : null}
      <ManageTags list={list} {...editingOpen("tags")} />
      <Members list={list} {...editingOpen("members")} />
      {owner ? null : <LeaveList list={list} {...editingOpen("leave")} />}
    </>
  );
}
