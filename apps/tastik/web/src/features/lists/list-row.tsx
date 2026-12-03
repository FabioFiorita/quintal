import { useDeleteList, useDuplicateList, useNewId } from "@tastik/client";
import { limits, type List } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { Link } from "@tanstack/react-router";
import { useId, useState } from "react";
import { useLanguage } from "../../language.tsx";
import { saveFailure } from "../saving.ts";
import { Confirm } from "../../ui/confirm.tsx";
import { ChevronRightIcon, EllipsisIcon } from "../../ui/icons.ts";
import { ListBadge } from "../../ui/list-badge.tsx";
import { Button } from "../../ui/shadcn/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../ui/shadcn/dropdown-menu.tsx";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "../../ui/shadcn/item.tsx";

export function ListRow({ list }: { list: List }) {
  const { t, locale } = useLanguage();
  const number = numbers(locale);
  const duplication = useDuplicateList();
  const removal = useDeleteList();
  const newId = useNewId();
  const [deleting, setDeleting] = useState(false);
  const progress = useId();

  function duplicate() {
    const name = t("lists.copyName", { name: list.name }).slice(0, limits.nameLength);
    duplication.mutate({ listId: list.id, copy: { id: newId(), name } });
  }

  return (
    <li className="animate-arrive">
      <Item
        variant="outline"
        className="relative has-[a:hover]:bg-muted has-[a:focus-visible]:border-ring has-[a:focus-visible]:ring-[3px] has-[a:focus-visible]:ring-ring/50"
      >
        <ItemMedia>
          <ListBadge glyph={list.icon} tone={list.color} />
        </ItemMedia>
        <ItemContent>
          <ItemTitle className="text-base">
            <Link
              to="/lists/$listId"
              params={{ listId: list.id }}
              aria-describedby={progress}
              className="outline-none after:absolute after:inset-0 after:rounded-2xl"
            >
              {list.name}
            </Link>
          </ItemTitle>
          <ItemDescription id={progress}>
            {t(`try.kind.${list.kind}`)} ·{" "}
            {t("try.progress", {
              done: number(list.doneCount),
              total: number(list.itemCount),
            })}
          </ItemDescription>
        </ItemContent>
        <ItemActions className="relative">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("lists.more", { name: list.name })}
                />
              }
            >
              <EllipsisIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto">
              <DropdownMenuItem onSelect={duplicate}>{t("lists.duplicate")}</DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
                {t("list.delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <ChevronRightIcon aria-hidden="true" className="size-4" />
        </ItemActions>
      </Item>
      {duplication.isError || removal.isError ? (
        <p role="alert" className="px-1 pt-1 text-sm text-destructive">
          {t(saveFailure(duplication.error ?? removal.error))}
        </p>
      ) : null}
      <Confirm
        open={deleting}
        onOpenChange={setDeleting}
        title={t("list.deleteTitle", { name: list.name })}
        description={t("list.deleteDetail")}
        confirm={t("list.deleteConfirm")}
        cancel={t("list.cancel")}
        onConfirm={() => removal.mutateAsync(list.id).catch(() => undefined)}
      />
    </li>
  );
}
