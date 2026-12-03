import { useDeleteItem, useUpdateItem } from "@tastik/client";
import { limits, stages, type Item } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { XIcon } from "../../ui/icons.ts";
import { useLanguage } from "../../language.tsx";
import { AmountInput } from "../../ui/amount-input.tsx";
import { Button } from "../../ui/shadcn/button.tsx";
import { Checkbox } from "../../ui/shadcn/checkbox.tsx";
import { Stepper } from "../../ui/stepper.tsx";

export function ItemRow({ item, hideCheckbox }: { item: Item; hideCheckbox: boolean }) {
  const { t, locale } = useLanguage();
  const update = useUpdateItem();
  const removal = useDeleteItem();
  const number = numbers(locale);
  const change = (changes: Parameters<typeof update.mutate>[0]["changes"]) =>
    update.mutate({ listId: item.listId, itemId: item.id, changes });
  const done = item.kind !== "kanban" && item.done;
  const nextStage =
    item.kind === "kanban" ? stages[(stages.indexOf(item.stage) + 1) % stages.length] : undefined;

  return (
    <li
      className="group flex min-h-14 animate-arrive items-center gap-3 border-b py-1.5 last:border-b-0"
      data-done={done ? "" : undefined}
    >
      {item.kind === "kanban" || hideCheckbox ? null : (
        <Checkbox
          className="size-5"
          checked={item.done}
          onCheckedChange={(checked) => change({ done: checked === true })}
          aria-label={item.name}
        />
      )}
      <span className="flex-1 truncate">
        <span className="bg-linear-to-r from-current to-current bg-size-[0%_1.5px] bg-position-[0_58%] bg-no-repeat transition-[background-size,color] duration-300 ease-(--ease-settle) group-data-done:bg-size-[100%_1.5px] group-data-done:text-muted-foreground">
          {item.name}
        </span>
      </span>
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
          text={number(item.amount)}
          locale={locale}
          label={t("list.amount", { name: item.name })}
          min={-limits.amount}
          max={limits.amount}
          onCommit={(amount) => change({ amount, version: item.version })}
        />
      ) : null}
      {item.kind === "kanban" && nextStage !== undefined ? (
        <Button
          variant="outline"
          size="sm"
          type="button"
          onClick={() => change({ stage: nextStage })}
          aria-label={t("try.moveTo", {
            name: item.name,
            stage: t(`try.stage.${item.stage}`),
            next: t(`try.stage.${nextStage}`),
          })}
        >
          <span key={item.stage} className="inline-block animate-settle">
            {t(`try.stage.${item.stage}`)}
          </span>
        </Button>
      ) : null}
      <Button
        variant="ghost"
        size="icon-sm"
        type="button"
        aria-label={t("list.deleteItem", { name: item.name })}
        onClick={() => removal.mutate({ listId: item.listId, itemId: item.id })}
      >
        <XIcon />
      </Button>
    </li>
  );
}
