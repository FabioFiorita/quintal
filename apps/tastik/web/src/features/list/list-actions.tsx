import {
  listAsMarkdown,
  useBulkItems,
  useDeleteList,
  useDuplicateList,
  useNewId,
} from "@tastik/client";
import { limits, type ListDetail } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { saveFailure } from "../saving.ts";
import { LeaveList, Members } from "../sharing/members.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import {
  CopyIcon,
  EllipsisIcon,
  FileTextIcon,
  ListChecksIcon,
  ListRestartIcon,
  LogOutIcon,
  PencilIcon,
  Settings2Icon,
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
import { Button } from "@quintal/ui/shadcn/button";
import { ListSettings } from "./list-settings.tsx";
import { ManageTags } from "./manage-tags.tsx";

type ListWide = "complete" | "reopen" | "deleteCompleted" | "reverseSigns";
type Asking = ListWide | "deleteList" | "duplicateWithFiles";
type Editing = "settings" | "tags" | "members" | "leave";

const wording = {
  complete: {
    label: "bulk.completeAll",
    title: "bulk.completeAllTitle",
    detail: "bulk.completeAllDetail",
  },
  reopen: { label: "bulk.reopenAll", title: "bulk.reopenAllTitle", detail: "bulk.reopenAllDetail" },
  deleteCompleted: {
    label: "bulk.deleteCompleted",
    title: "bulk.deleteCompletedTitle",
    detail: "bulk.deleteCompletedDetail",
  },
  reverseSigns: {
    label: "bulk.reverseSigns",
    title: "bulk.reverseSignsTitle",
    detail: "bulk.reverseSignsDetail",
  },
} as const;

const quiet = "text-muted-foreground aria-expanded:bg-muted aria-expanded:text-foreground";

export function ListActions({
  list,
  onRename,
  onSelect,
}: {
  list: ListDetail;
  onRename: () => void;
  onSelect: () => void;
}) {
  const { t, locale } = useLanguage();
  const navigate = useNavigate();
  const bulk = useBulkItems();
  const removal = useDeleteList();
  const duplication = useDuplicateList();
  const newId = useNewId();
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState<{ action: Asking; open: boolean }>({
    action: "complete",
    open: false,
  });
  const [editing, setEditing] = useState<Editing | null>(null);
  const owner = list.role === "owner";
  const hasItems = list.items.length > 0;
  const hasAmounts = list.items.some((item) => item.kind === "calculator");
  const ask = (action: Asking) => setAsking({ action, open: true });
  const shown = asking.action;
  const editingOpen = (dialog: Editing) => ({
    open: editing === dialog,
    onOpenChange: (open: boolean) => setEditing(open ? dialog : null),
  });

  const copyMarkdown = () => {
    const markdown = listAsMarkdown(list, {
      stages: {
        todo: t("try.stage.todo"),
        doing: t("try.stage.doing"),
        done: t("try.stage.done"),
      },
      tag: t("copyList.tag"),
      total: t("try.total"),
      number: numbers(locale),
    });
    navigator.clipboard
      .writeText(markdown)
      .then(() => setCopied(true))
      .catch(() => undefined);
  };

  async function duplicate() {
    const name = t("lists.copyName", { name: list.name }).slice(0, limits.nameLength);
    const copy = await duplication
      .mutateAsync({ listId: list.id, copy: { id: newId(), name } })
      .catch(() => undefined);
    if (copy) await navigate({ to: "/lists/$listId", params: { listId: copy.id } });
  }

  async function deleteList() {
    const deleted = await removal.mutateAsync(list.id).then(
      () => true,
      () => false,
    );
    if (deleted) await navigate({ to: "/" });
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
            title: t(wording[shown].title, { name: list.name }),
            description: t(wording[shown].detail),
            confirm: t(wording[shown].label),
            destructive: shown === "deleteCompleted",
            onConfirm: () =>
              bulk
                .mutateAsync({ listId: list.id, change: { action: shown } })
                .catch(() => undefined),
          };
  const failure = duplication.error ?? removal.error;

  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        className={quiet}
        aria-label={t(owner ? "sharing.share" : "sharing.members")}
        title={t(owner ? "sharing.share" : "sharing.members")}
        onClick={() => setEditing("members")}
      >
        {owner ? <UserPlusIcon /> : <UsersIcon />}
      </Button>
      <DropdownMenu onOpenChange={(open) => (open ? setCopied(false) : undefined)}>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              className={quiet}
              aria-label={t("bulk.menu")}
              title={t("bulk.menu")}
            />
          }
        >
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-56">
          <DropdownMenuGroup>
            {owner ? (
              <>
                <DropdownMenuItem onSelect={onRename}>
                  <PencilIcon />
                  {t("list.rename")}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setEditing("settings")}>
                  <Settings2Icon />
                  {t("editList.title")}
                </DropdownMenuItem>
              </>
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
                  disabled={list.doneCount === list.itemCount}
                  onSelect={() => ask("complete")}
                >
                  <ListChecksIcon />
                  {t("bulk.completeAll")}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={list.doneCount === 0} onSelect={() => ask("reopen")}>
                  <ListRestartIcon />
                  {t("bulk.reopenAll")}
                </DropdownMenuItem>
                {hasAmounts ? (
                  <DropdownMenuItem onSelect={() => ask("reverseSigns")}>
                    <span aria-hidden="true" className="w-4 text-center font-medium">
                      ±
                    </span>
                    {t("bulk.reverseSigns")}
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem
                  disabled={list.doneCount === 0}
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
      {failure ? (
        <p role="alert" className="sr-only">
          {t(saveFailure(failure))}
        </p>
      ) : null}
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
      {owner ? <ListSettings list={list} {...editingOpen("settings")} /> : null}
      <ManageTags list={list} {...editingOpen("tags")} />
      <Members list={list} {...editingOpen("members")} />
      {owner ? null : <LeaveList list={list} {...editingOpen("leave")} />}
    </>
  );
}
