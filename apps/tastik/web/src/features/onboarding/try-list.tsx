import { ScenePanel, type DemoProps } from "@quintal/onboarding/web";
import { Checkbox } from "@quintal/ui/shadcn/checkbox";
import {
  firstListName,
  starterListWords,
  starterLists,
  useTriedLists,
  useTryList,
  type StarterListName,
  type TastikOnboarding,
} from "@tastik/client";
import { isDone, limits } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useId } from "react";
import { useLanguage } from "../../language.tsx";
import { ListBadge } from "../../ui/list-badge.tsx";
import { Stepper } from "../../ui/stepper.tsx";
import { StageCircle } from "../list/stage-circle.tsx";

export const tryRows = "rounded-xl bg-background ring-1 ring-foreground/10";
export const tryRow = "group flex min-h-12 items-center gap-3 border-b px-4 py-1.5 last:border-b-0";
export const struck =
  "bg-linear-to-r from-current to-current bg-size-[0%_1.5px] bg-position-[0_58%] bg-no-repeat transition-[background-size,color] duration-300 ease-(--ease-settle) group-data-done:bg-size-[100%_1.5px] group-data-done:text-muted-foreground";

export function TryNudge({ checked, answers }: DemoProps<TastikOnboarding>) {
  const { t } = useLanguage();
  const tried = useTriedLists();
  return checked && !tried(firstListName(answers)) ? (
    <p role="alert" className="text-sm text-destructive">
      {t("onboarding.demo.nudge")}
    </p>
  ) : null;
}

export function TryListScene({ name }: { name: StarterListName }) {
  const { t, locale } = useLanguage();
  const id = useId();
  const list = useTryList(name);
  const words = starterListWords(t);
  const { kind, icon, color } = starterLists[name];

  return (
    <ScenePanel>
      <div className="flex min-h-10 items-center gap-3">
        <ListBadge glyph={icon} tone={color} />
        <span className="flex-1 truncate font-medium">{words.names[name]}</span>
        <span className="text-sm text-muted-foreground tabular-nums">
          {kind === "calculator"
            ? `${t("try.total")} ${numbers(locale, "amount")(list.total)}`
            : t("try.progress", { done: list.done, total: list.items.length })}
        </span>
      </div>
      <ul className={tryRows}>
        {list.items.map((item, index) => {
          const label = words.items[item.item];
          const box = `${id}-${item.item}`;
          return (
            <li key={item.item} className={tryRow} data-done={isDone(item) ? "" : undefined}>
              {item.kind === "kanban" ? (
                <StageCircle
                  name={label}
                  stage={item.stage}
                  onAdvance={(next) => list.move(index, next)}
                />
              ) : (
                <Checkbox
                  id={box}
                  className="size-5"
                  checked={item.done}
                  onCheckedChange={(checked) => list.tick(index, checked === true)}
                />
              )}
              <span className="grid min-w-0 flex-1">
                {item.kind === "kanban" ? (
                  <>
                    <span className="truncate">
                      <span className={struck}>{label}</span>
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {t(`try.stage.${item.stage}`)}
                    </span>
                  </>
                ) : (
                  <label htmlFor={box} className="truncate">
                    <span className={struck}>{label}</span>
                  </label>
                )}
              </span>
              {item.kind === "stepper" ? (
                <Stepper
                  value={item.count}
                  step={1}
                  locale={locale}
                  label={label}
                  fewer={t("try.fewer", { name: label })}
                  more={t("try.more", { name: label })}
                  onValueChange={(count) => list.count(index, Math.min(count, limits.count))}
                />
              ) : null}
              {item.kind === "calculator" ? (
                <span className="tabular-nums">{numbers(locale, "amount")(item.amount)}</span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </ScenePanel>
  );
}
