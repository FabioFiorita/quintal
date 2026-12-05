import { listAsMarkdown, useBulkItems } from "@tastik/client";
import type { ListDetail } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import { EllipsisIcon } from "../../ui/icons.ts";
import { Button } from "@quintal/ui/shadcn/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@quintal/ui/shadcn/dropdown-menu";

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
  const { t, locale } = useLanguage();
  const bulk = useBulkItems();
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState<{ action: ListWide; open: boolean }>({
    action: "complete",
    open: false,
  });
  const ask = (action: ListWide) => setAsking({ action, open: true });
  const hasAmounts = list.items.some((item) => item.kind === "calculator");
  const shown = asking.action;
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

  return (
    <>
      <DropdownMenu onOpenChange={(open) => (open ? setCopied(false) : undefined)}>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label={t("bulk.menu")} />}
        >
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto">
          <DropdownMenuItem onSelect={onSelect}>{t("bulk.select")}</DropdownMenuItem>
          <DropdownMenuItem closeOnSelect={false} onSelect={copyMarkdown}>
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
