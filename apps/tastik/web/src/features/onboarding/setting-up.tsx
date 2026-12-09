import { ScenePanel } from "@quintal/onboarding/web";
import { Checkbox } from "@quintal/ui/shadcn/checkbox";
import {
  settingUpBeat,
  startingItems,
  starterListWords,
  starterLists,
  type StarterListName,
} from "@tastik/client";
import { numbers } from "@tastik/i18n";
import { cn } from "cn";
import { useLanguage } from "../../language.tsx";
import { useBeats } from "../../ui/beats.ts";
import { ListBadge } from "../../ui/list-badge.tsx";
import { Tally } from "../../ui/tally.tsx";
import { StageCircle } from "../list/stage-circle.tsx";
import { struck, tryRow, tryRows } from "./try-list.tsx";

export function SettingUpScene({ name }: { name: StarterListName }) {
  const { t, locale } = useLanguage();
  const words = starterListWords(t);
  const number = numbers(locale);
  const { icon, color } = starterLists[name];
  const items = startingItems(name);
  const shown = useBeats(items.length, settingUpBeat(items.length));
  return (
    <ScenePanel>
      <div className="flex min-h-10 items-center gap-3">
        <ListBadge glyph={icon} tone={color} />
        <span className="flex-1 truncate font-medium">{words.names[name]}</span>
        <Tally count={shown} className="h-8" />
      </div>
      <ul className={tryRows}>
        {items.map((item, index) => {
          const label = words.items[item.item];
          const done = item.stage === undefined ? item.done : item.stage === "done";
          const value = item.count ?? item.amount;
          return (
            <li
              key={item.item}
              aria-hidden={index < shown ? undefined : true}
              data-done={done ? "" : undefined}
              className={cn(
                tryRow,
                "transition-[opacity,translate] duration-300 ease-out",
                index < shown ? "opacity-100" : "-translate-x-2 opacity-0",
              )}
            >
              {item.stage === undefined ? (
                <Checkbox
                  className="pointer-events-none size-5"
                  checked={done}
                  tabIndex={-1}
                  aria-hidden
                />
              ) : (
                <StageCircle name={label} stage={item.stage} />
              )}
              <span className="grid min-w-0 flex-1">
                <span className="truncate">
                  <span className={struck}>{label}</span>
                </span>
                {item.stage === undefined ? null : (
                  <span className="text-sm text-muted-foreground">
                    {t(`try.stage.${item.stage}`)}
                  </span>
                )}
              </span>
              {value === undefined ? null : (
                <span className="tabular-nums">{number(value)}</span>
              )}
            </li>
          );
        })}
      </ul>
    </ScenePanel>
  );
}
