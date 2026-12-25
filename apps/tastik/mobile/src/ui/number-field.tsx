import { NumberField as SharedNumberField, type NumberFieldProps } from "@quintal/ui/mobile";
import { useLanguage } from "./language.ts";

export function NumberField(field: NumberFieldProps) {
  const { t, locale } = useLanguage();
  return (
    <SharedNumberField
      {...field}
      locale={locale}
      askWhich={(one, other) => t("error.whichNumber", { one, other })}
    />
  );
}
