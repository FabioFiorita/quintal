import {
  listQueryOptions,
  useDeleteList,
  useDuplicateList,
  useIsOffline,
  useNewId,
  useTastikClient,
} from "@tastik/client";
import { limits, type List } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useId, useState } from "react";
import { useLanguage } from "../../language.tsx";
import { saveFailure } from "../saving.ts";
import { LeaveList } from "../sharing/members.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import { ChevronRightIcon, EllipsisIcon } from "../../ui/icons.ts";
import { ListBadge } from "../../ui/list-badge.tsx";
import { IconButton } from "@quintal/ui/web";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../ui/menu.tsx";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@quintal/ui/shadcn/item";

export function ListRow({ list }: { list: List }) {
  const { t, locale } = useLanguage();
  const number = numbers(locale);
  const duplication = useDuplicateList();
  const removal = useDeleteList();
  const newId = useNewId();
  const client = useTastikClient();
  const queryClient = useQueryClient();
  const offline = useIsOffline();
  const [deleting, setDeleting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [copyingFiles, setCopyingFiles] = useState(false);
  const [readFailure, setReadFailure] = useState<unknown>();
  const progress = useId();
  const failure = readFailure ?? duplication.error ?? removal.error;
  const kind = t(`try.kind.${list.kind}`);
  const shared = list.shared ? t("sharing.shared") : null;
  const done =
    list.itemCount === 0
      ? null
      : t("try.progress", { done: number(list.doneCount), total: number(list.itemCount) });

  function copy() {
    const name = t("lists.copyName", { name: list.name }).slice(0, limits.nameLength);
    return duplication.mutateAsync({ listId: list.id, copy: { id: newId(), name } });
  }

  async function duplicate() {
    setReadFailure(undefined);
    if (offline) {
      await copy().catch(() => undefined);
      return;
    }
    try {
      const detail = await queryClient.fetchQuery(listQueryOptions(client, list.id));
      if (detail.attachments.length > 0) setCopyingFiles(true);
      else await copy().catch(() => undefined);
    } catch (error) {
      setReadFailure(error);
    }
  }

  return (
    <li className="animate-arrive border-b last:border-b-0">
      <div className="relative">
        <Item
          className="rounded-none px-4 py-3 hover:bg-muted/50"
          render={
            <Link
              to="/lists/$listId"
              params={{ listId: list.id }}
              aria-label={list.name}
              aria-describedby={progress}
            />
          }
        >
          <ItemMedia>
            <ListBadge glyph={list.icon} tone={list.color} className="size-9 rounded-lg" />
          </ItemMedia>
          <ItemContent className="mr-10">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <ItemTitle className="max-w-full text-base">{list.name}</ItemTitle>
              {done ? (
                <span aria-hidden="true" className="shrink-0 text-sm text-muted-foreground">
                  {done}
                </span>
              ) : null}
            </div>
            <span id={progress} className="sr-only">
              {[kind, shared, done].filter((detail) => detail !== null).join(", ")}
            </span>
            <ItemDescription aria-hidden="true">{kind}</ItemDescription>
            {shared ? <ItemDescription aria-hidden="true">{shared}</ItemDescription> : null}
          </ItemContent>
          <ItemActions>
            <ChevronRightIcon aria-hidden="true" className="size-4" />
          </ItemActions>
        </Item>
        <div className="absolute inset-y-0 right-10 flex items-center">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <IconButton
                  label={t("lists.more", { name: list.name })}
                  className="text-muted-foreground"
                />
              }
            >
              <EllipsisIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto">
              <DropdownMenuItem onSelect={() => void duplicate()}>
                {t("lists.duplicate")}
              </DropdownMenuItem>
              {list.role === "owner" ? (
                <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
                  {t("list.delete")}
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem variant="destructive" onSelect={() => setLeaving(true)}>
                  {t("sharing.leave")}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {failure ? (
        <p role="alert" className="px-4 pb-2 text-sm text-destructive">
          {t(saveFailure(failure))}
        </p>
      ) : null}
      <Confirm
        open={copyingFiles}
        onOpenChange={setCopyingFiles}
        title={t("lists.duplicateWithFilesTitle", { name: list.name })}
        description={t("lists.duplicateWithFilesDetail")}
        confirm={t("editList.duplicate")}
        cancel={t("list.cancel")}
        destructive={false}
        onConfirm={() => copy().catch(() => undefined)}
      />
      <Confirm
        open={deleting}
        onOpenChange={setDeleting}
        title={t("list.deleteTitle", { name: list.name })}
        description={t("list.deleteDetail")}
        confirm={t("list.deleteConfirm")}
        cancel={t("list.cancel")}
        onConfirm={() => removal.mutateAsync(list.id).catch(() => undefined)}
      />
      {list.role === "owner" ? null : (
        <LeaveList list={list} open={leaving} onOpenChange={setLeaving} />
      )}
    </li>
  );
}
