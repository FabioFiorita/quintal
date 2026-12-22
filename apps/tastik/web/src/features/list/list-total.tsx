import { listTotal, tickedTotal } from "@tastik/contracts";
import { numbers, translator, type Locale } from "@tastik/i18n";
import { RollingNumber } from "../../ui/rolling-number.tsx";

export function ListTotal({
  items,
  locale,
  className,
}: {
  items: Parameters<typeof listTotal>[0];
  locale: Locale;
  className: string;
}) {
  const t = translator(locale);
  const amount = numbers(locale, "amount");
  const total = listTotal(items);
  const ticked = tickedTotal(items);
  return (
    <div className={`grid gap-1 ${className}`}>
      {ticked === undefined ? null : (
        <p className="flex items-baseline justify-between text-muted-foreground">
          <span>{t("list.ticked")}</span>
          <RollingNumber value={ticked} text={amount(ticked)} />
        </p>
      )}
      <p className="flex items-baseline justify-between font-heading text-xl font-semibold">
        <span>{t(ticked === undefined ? "try.total" : "list.left")}</span>
        <RollingNumber value={total} text={amount(total)} className="text-selected" />
      </p>
    </div>
  );
}
