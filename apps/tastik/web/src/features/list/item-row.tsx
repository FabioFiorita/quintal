import { useUpdateItem, type AttachmentBadge as Badge } from "@tastik/client";
import { limits, stages, type Item } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { ArrowRightIcon } from "../../ui/icons.ts";
import { useLanguage } from "../../language.tsx";
import { AmountInput } from "../../ui/amount-input.tsx";
import { Button } from "@quintal/ui/shadcn/button";
import { Checkbox } from "@quintal/ui/shadcn/checkbox";
import { ReorderHandle, ReorderItem } from "../../ui/reorder-list.tsx";
import { Stepper } from "../../ui/stepper.tsx";
import { AttachmentBadge } from "./attachment-badge.tsx";
import { ItemMenu } from "./item-menu.tsx";
import { AddedBy } from "../sharing/added-by.tsx";

export function ItemRow({
  item,
  attachments,
  addedBy,
  hideCheckbox,
  reorderHint,
  selected,
  onEdit,
}: {
  item: Item;
  attachments: Badge | undefined;
  addedBy: string | undefined;
  hideCheckbox: boolean;
  reorderHint?: string;
  selected?: boolean;
  onEdit: () => void;
}) {
  const { t, locale } = useLanguage();
  const update = useUpdateItem();
  const number = numbers(locale);
  const change = (changes: Parameters<typeof update.mutate>[0]["changes"]) =>
    update.mutate({ listId: item.listId, itemId: item.id, changes });
  const done = item.kind !== "kanban" && item.done;
  const firstLine = item.notes.split("\n", 1)[0]?.trim() ?? "";
  const host = item.url === null ? undefined : URL.parse(item.url)?.host;
  const nextStage =
    item.kind === "kanban" ? stages[(stages.indexOf(item.stage) + 1) % stages.length] : undefined;

  const content = (
    <>
      {item.kind === "kanban" || hideCheckbox ? null : (
        <Checkbox
          className="relative z-10 size-5"
          checked={item.done}
          onCheckedChange={(checked) => change({ done: checked === true })}
          aria-label={item.name}
        />
      )}
      <div className="grid min-w-20 flex-1">
        <button
          type="button"
          onClick={onEdit}
          aria-label={t("list.editItem", { name: item.name })}
          aria-current={selected || undefined}
          className="truncate rounded-md text-left outline-none after:absolute after:inset-0 after:rounded-none focus-visible:after:ring-2 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
        >
          <span className="bg-linear-to-r from-current to-current bg-size-[0%_1.5px] bg-position-[0_58%] bg-no-repeat transition-[background-size,color] duration-300 ease-(--ease-settle) group-data-done:bg-size-[100%_1.5px] group-data-done:text-muted-foreground">
            {item.name}
          </span>
        </button>
        {firstLine === "" ? null : (
          <span className="truncate text-sm text-muted-foreground">{firstLine}</span>
        )}
        <AddedBy name={addedBy} className="truncate text-sm text-muted-foreground" />
        {host === undefined || item.url === null ? null : (
          <a
            href={item.url}
            target="_blank"
            rel="noreferrer noopener"
            aria-label={t("item.openLink", { host })}
            className="relative z-10 w-fit truncate text-sm text-primary underline-offset-4 hover:underline"
          >
            {host}
          </a>
        )}
      </div>
      <AttachmentBadge badge={attachments} />
      {item.kind === "stepper" ? (
        <div className="relative z-10">
          <Stepper
            value={item.count}
            step={item.step}
            locale={locale}
            label={item.name}
            fewer={t("try.fewer", { name: item.name })}
            more={t("try.more", { name: item.name })}
            onValueChange={(count) => change({ count: Math.min(count, limits.count) })}
          />
        </div>
      ) : null}
      {item.kind === "calculator" ? (
        <div className="relative z-10">
          <AmountInput
            value={item.amount}
            text={number(item.amount)}
            locale={locale}
            label={t("list.amount", { name: item.name })}
            min={-limits.amount}
            max={limits.amount}
            onCommit={(amount) => change({ amount, version: item.version })}
          />
        </div>
      ) : null}
      {item.kind === "kanban" && nextStage !== undefined ? (
        <Button
          variant="outline"
          size="sm"
          type="button"
          className="relative z-10"
          onClick={() => change({ stage: nextStage })}
          aria-label={t("try.moveTo", {
            name: item.name,
            stage: t(`try.stage.${item.stage}`),
            next: t(`try.stage.${nextStage}`),
          })}
        >
          <ArrowRightIcon aria-hidden="true" />
          <span key={item.stage} className="inline-block animate-settle">
            {t(`try.stage.${nextStage}`)}
          </span>
        </Button>
      ) : null}
      <ItemMenu item={item} hasFiles={attachments !== undefined} onEdit={onEdit} />
    </>
  );
  const className = `group relative flex min-h-12 animate-arrive flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-1.5 transition-colors ${selected ? "bg-accent" : "bg-background hover:bg-muted/50"}`;

  return reorderHint === undefined ? (
    <li className={className} data-done={done ? "" : undefined}>
      {content}
    </li>
  ) : (
    <ReorderItem value={item.id} className={className} data-done={done ? "" : undefined}>
      <ReorderHandle
        value={item.id}
        label={t("list.reorder", { name: item.name })}
        hint={reorderHint}
      />
      {content}
    </ReorderItem>
  );
}
