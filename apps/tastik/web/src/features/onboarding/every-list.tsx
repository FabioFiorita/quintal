import { starterLists, starterListWords, tastikOnboarding } from "@tastik/client";
import { useLanguage } from "../../language.tsx";
import { ListBadge } from "../../ui/list-badge.tsx";

const names = tastikOnboarding.steps.flatMap((step) =>
  step.id === "lists_most" ? step.options : [],
);

export function EveryList() {
  const { t } = useLanguage();
  const words = starterListWords(t);
  return (
    <ul className="grid rounded-2xl bg-muted/50 px-4 py-1">
      {names.map((name) => {
        const list = starterLists[name];
        return (
          <li key={name} className="flex min-h-14 items-center gap-3 border-b last:border-b-0">
            <ListBadge glyph={list.icon} tone={list.color} />
            <span className="flex min-w-0 flex-1 flex-col py-1.5 sm:flex-row sm:items-center sm:gap-3">
              <span className="truncate sm:flex-1">{words.names[name]}</span>
              <span className="text-sm text-muted-foreground">{t(`try.kind.${list.kind}`)}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
