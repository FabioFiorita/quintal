import { around } from "@quintal/landing/contracts";
import { numbers, translator, type Locale } from "@tastik/i18n";
import { RollingNumber } from "@tastik/web/rolling-number";

const doneMarker = "\u2060\u2063\u2060";

export function Progress({ locale, done, total }: { locale: Locale; done: number; total: number }) {
  const t = translator(locale);
  const parts = around(t("try.progress", { done: doneMarker, total }), doneMarker);
  if (!parts) return t("try.progress", { done, total });
  return (
    <>
      {parts[0]}
      <RollingNumber value={done} text={numbers(locale)(done)} />
      {parts[1]}
    </>
  );
}
