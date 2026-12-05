import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@quintal/ui/shadcn/card";
import type { RevealProps } from "@quintal/onboarding/web";
import { starterList, starterListWords, type TastikOnboarding } from "@tastik/client";
import { numbers } from "@tastik/i18n";
import { useLanguage } from "../../language.tsx";
import { CheckIcon } from "../../ui/icons.ts";
import { ListBadge } from "../../ui/list-badge.tsx";

const row = "flex min-h-12 items-center gap-3 border-b py-1.5 last:border-b-0";

export function StarterListPreview({ answers }: RevealProps<TastikOnboarding>) {
  const { t, locale } = useLanguage();
  const list = starterList(answers);
  const words = starterListWords(t);
  const number = numbers(locale);
  const total = list.items.reduce((sum, item) => sum + ("amount" in item ? item.amount : 0), 0);

  return (
    <Card>
      <CardHeader className="flex items-center gap-3">
        <ListBadge glyph={list.icon} tone={list.color} />
        <div className="grid gap-0.5">
          <CardTitle className="text-lg">{words.names[list.name]}</CardTitle>
          <CardDescription>{t(`try.kind.${list.kind}`)}</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        <ul>
          {list.items.map((item) => (
            <li key={item.item} className={row}>
              {list.kind === "simple" ? (
                <span
                  aria-hidden="true"
                  className={`flex size-5 shrink-0 items-center justify-center rounded-[6px] border ${"done" in item ? "border-primary bg-primary text-primary-foreground" : "border-input"}`}
                >
                  {"done" in item ? <CheckIcon className="size-3.5" /> : null}
                </span>
              ) : null}
              <span
                className={`flex-1 ${"done" in item ? "text-muted-foreground line-through" : ""}`}
              >
                {words.items[item.item]}
              </span>
              {"count" in item ? (
                <span className="font-semibold tabular-nums">{number(item.count)}</span>
              ) : null}
              {"amount" in item ? (
                <span className="font-semibold tabular-nums">{number(item.amount)}</span>
              ) : null}
              {"stage" in item ? (
                <span className="text-sm text-muted-foreground">
                  {t(`try.stage.${item.stage}`)}
                </span>
              ) : null}
            </li>
          ))}
          {list.kind === "calculator" ? (
            <li className="flex min-h-12 items-center gap-3 pt-1.5 font-semibold">
              <span className="flex-1">{t("try.total")}</span>
              <span className="tabular-nums">{number(total)}</span>
            </li>
          ) : null}
        </ul>
        <p className="text-sm text-muted-foreground">{words.sharing[list.sharedWith]}</p>
      </CardContent>
    </Card>
  );
}
