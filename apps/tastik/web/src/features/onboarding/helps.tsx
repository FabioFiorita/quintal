import { Card, CardContent, CardHeader, CardTitle } from "@quintal/ui/shadcn/card";
import type { AccountProps } from "@quintal/onboarding/web";
import { helpsWith, helpWords, type TastikOnboarding } from "@tastik/client";
import { useLanguage } from "../../language.tsx";
import { CheckIcon } from "../../ui/icons.ts";

export function HowTastikHelps({ answers }: Pick<AccountProps<TastikOnboarding>, "answers">) {
  const { t } = useLanguage();
  const words = helpWords(t);
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{t("onboarding.helps.title")}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-2">
          {helpsWith(answers).map((line) => (
            <li key={line} className="flex items-start gap-3">
              <CheckIcon aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary" />
              {words[line]}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
