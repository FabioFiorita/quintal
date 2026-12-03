import { useBulkItems } from "@tastik/client";
import type { ListDetail } from "@tastik/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import { EllipsisIcon } from "../../ui/icons.ts";
import { Button } from "../../ui/shadcn/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../ui/shadcn/dropdown-menu.tsx";

type ListWide = "complete" | "reopen" | "deleteCompleted" | "reverseSigns";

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

export function ListActions({ list, onSelect }: { list: ListDetail; onSelect: () => void }) {
  const { t } = useLanguage();
  const bulk = useBulkItems();
  const [asking, setAsking] = useState<{ action: ListWide; open: boolean }>({
    action: "complete",
    open: false,
  });
  const ask = (action: ListWide) => setAsking({ action, open: true });
  const hasAmounts = list.items.some((item) => item.kind === "calculator");
  const shown = asking.action;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label={t("bulk.menu")} />}
        >
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto">
          <DropdownMenuItem onSelect={onSelect}>{t("bulk.select")}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={list.doneCount === list.itemCount}
            onSelect={() => ask("complete")}
          >
            {t("bulk.completeAll")}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={list.doneCount === 0} onSelect={() => ask("reopen")}>
            {t("bulk.reopenAll")}
          </DropdownMenuItem>
          {hasAmounts ? (
            <DropdownMenuItem onSelect={() => ask("reverseSigns")}>
              {t("bulk.reverseSigns")}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            disabled={list.doneCount === 0}
            onSelect={() => ask("deleteCompleted")}
          >
            {t("bulk.deleteCompleted")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Confirm
        open={asking.open}
        onOpenChange={(open) => setAsking({ action: shown, open })}
        title={t(wording[shown].title, { name: list.name })}
        description={t(wording[shown].detail)}
        confirm={t(wording[shown].label)}
        cancel={t("list.cancel")}
        destructive={shown === "deleteCompleted"}
        onConfirm={() =>
          bulk.mutateAsync({ listId: list.id, change: { action: shown } }).catch(() => undefined)
        }
      />
    </>
  );
}
