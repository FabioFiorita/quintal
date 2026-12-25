import { ScenePanel, type SceneProps } from "@quintal/onboarding/web";
import { Checkbox } from "@quintal/ui/shadcn/checkbox";
import {
  firstListName,
  settingUpBeat,
  startingItems,
  starterListWords,
  starterLists,
  type TastikOnboarding,
} from "@tastik/client";
import { isDone } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useLanguage } from "../../language.tsx";
import { useBeats } from "../../ui/beats.ts";
import { ListBadge } from "../../ui/list-badge.tsx";
import { Tally } from "../../ui/tally.tsx";
import { StruckText } from "../../ui/struck-text.tsx";
import { StageCircle } from "../list/stage-circle.tsx";
import { tryRow, tryRows } from "./try-list.tsx";

export function SettingUpScene({ answers }: SceneProps<TastikOnboarding>) {
  const { t, locale } = useLanguage();
  const words = starterListWords(t);
  const number = numbers(locale);
  const name = firstListName(answers);
  const { icon, color } = starterLists[name];
  const items = startingItems(name);
  const shown = useBeats(items.length, settingUpBeat(items.length));
  return (
    <div aria-hidden inert>
      <ScenePanel>
        <div className="flex min-h-10 items-center gap-3">
          <ListBadge glyph={icon} tone={color} />
          <span className="flex-1 truncate font-medium">{words.names[name]}</span>
          <Tally count={shown} className="h-8" />
        </div>
        <ul className={tryRows}>
          {items.map((item, index) => {
            const label = words.items[item.item];
            return (
              <li
                key={item.item}
                data-done={isDone(item) ? "" : undefined}
                className={`${tryRow} transition-[opacity,translate,visibility] duration-300 ease-out ${index < shown ? "visible opacity-100" : "invisible -translate-x-2 opacity-0"}`}
              >
                {item.kind === "kanban" ? (
                  <StageCircle t={t} name={label} stage={item.stage} />
                ) : (
                  <Checkbox className="size-5" checked={item.done} />
                )}
                <span className="grid min-w-0 flex-1">
                  <span className="truncate">
                    <StruckText>{label}</StruckText>
                  </span>
                  {item.kind === "kanban" ? (
                    <span className="text-sm text-muted-foreground">
                      {t(`try.stage.${item.stage}`)}
                    </span>
                  ) : null}
                </span>
                {item.kind === "stepper" ? (
                  <span className="tabular-nums">{number(item.count)}</span>
                ) : null}
                {item.kind === "calculator" ? (
                  <span className="tabular-nums">{numbers(locale, "amount")(item.amount)}</span>
                ) : null}
              </li>
            );
          })}
        </ul>
      </ScenePanel>
    </div>
  );
}
