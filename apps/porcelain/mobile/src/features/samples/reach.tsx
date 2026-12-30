import { useLanguage } from "../../language.ts";
import { Choice } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";

export type Reaches = "all" | "one";

export function useReachWords() {
  const { t } = useLanguage();
  const { format } = useCounts();
  return (alike: readonly string[]) =>
    alike.length > 0
      ? t("samples.for.all", { number: format(alike.length + 1) })
      : t("samples.for.one");
}

export function Reach({
  alike,
  value,
  onChange,
}: {
  alike: readonly string[];
  value: Reaches;
  onChange: (value: Reaches) => void;
}) {
  const { t } = useLanguage();
  const wordsOf = useReachWords();
  if (alike.length === 0) return null;
  return (
    <Choice
      label={t("samples.for")}
      value={value}
      options={[
        { value: "all", label: wordsOf(alike) },
        { value: "one", label: wordsOf([]) },
      ]}
      onChange={onChange}
    />
  );
}
