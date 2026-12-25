import { addedByName, attachmentBadge, useChangeItem } from "@tastik/client";
import {
  firstNoteLine,
  isDone,
  limits,
  linkHost,
  type Item,
  type ListDetail,
} from "@tastik/contracts";
import { itemPrices } from "@tastik/i18n";
import { useLanguage } from "../../language.tsx";
import { AmountInput } from "../../ui/amount-input.tsx";
import { Checkbox } from "@quintal/ui/shadcn/checkbox";
import { ReorderHandle, ReorderItem } from "../../ui/reorder-list.tsx";
import { Stepper } from "../../ui/stepper.tsx";
import { StruckText } from "../../ui/struck-text.tsx";
import { AttachmentBadge } from "./attachment-badge.tsx";
import { ItemContextMenu, ItemMenu, useItemActions } from "./item-menu.tsx";
import { StageCircle } from "./stage-circle.tsx";
import { AddedBy } from "../sharing/added-by.tsx";

export function ItemRow({
  list,
  me,
  item,
  reorderHint,
  selected,
  onEdit,
}: {
  list: ListDetail;
  me: string | undefined;
  item: Item;
  reorderHint?: string;
  selected?: boolean;
  onEdit: () => void;
}) {
  const { t, locale } = useLanguage();
  const change = useChangeItem(item);
  const done = isDone(item);
  const firstNote = firstNoteLine(item.notes);
  const attachments = attachmentBadge(t, list.attachments, item.id);
  const actions = useItemActions({ item, hasFiles: attachments !== undefined, onEdit });

  const content = (
    <>
      {item.kind === "kanban" ? (
        <StageCircle
          t={t}
          name={item.name}
          stage={item.stage}
          onAdvance={(stage) => change({ stage })}
        />
      ) : list.hideCheckboxes ? null : (
        <Checkbox
          className="size-5"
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
          className="flex min-h-9 w-full items-center rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <StruckText className="min-w-0 truncate">{item.name}</StruckText>
        </button>
        {firstNote ? (
          <span className="truncate text-sm text-muted-foreground">{firstNote}</span>
        ) : null}
        <AddedBy
          name={addedByName(list, item, me)}
          className="truncate text-sm text-muted-foreground"
        />
        {item.url === null ? null : (
          <a
            href={item.url}
            target="_blank"
            rel="noreferrer noopener"
            aria-label={t("item.openLink", { host: linkHost(item.url) })}
            className="w-fit truncate text-sm text-selected underline-offset-4 hover:underline"
          >
            {linkHost(item.url)}
          </a>
        )}
      </div>
      <AttachmentBadge badge={attachments} />
      {item.kind === "stepper" ? (
        <Stepper
          value={item.count}
          step={item.step}
          locale={locale}
          label={item.name}
          fewer={t("try.fewer", { name: item.name })}
          more={t("try.more", { name: item.name })}
          onValueChange={(count) => change({ count: Math.min(count, limits.count) })}
        />
      ) : null}
      {item.kind === "calculator" ? (
        <AmountInput
          value={item.amount}
          text={itemPrices(locale)(item)}
          locale={locale}
          label={t("list.amount", { name: item.name })}
          min={-limits.amount}
          max={limits.amount}
          onCommit={(amount) => change({ amount, version: item.version })}
        />
      ) : null}
      <ItemMenu actions={actions} />
      {actions.dialogs}
    </>
  );
  const className = `group flex min-h-12 animate-arrive flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-1.5 transition-colors ${selected ? "bg-accent" : "bg-background hover:bg-muted/50"}`;

  return reorderHint === undefined ? (
    <ItemContextMenu
      actions={actions}
      row={<li className={className} data-done={done ? "" : undefined} />}
    >
      {content}
    </ItemContextMenu>
  ) : (
    <ItemContextMenu
      actions={actions}
      row={<ReorderItem value={item.id} className={className} data-done={done ? "" : undefined} />}
    >
      <ReorderHandle
        value={item.id}
        label={t("list.reorder", { name: item.name })}
        hint={reorderHint}
      />
      {content}
    </ItemContextMenu>
  );
}
