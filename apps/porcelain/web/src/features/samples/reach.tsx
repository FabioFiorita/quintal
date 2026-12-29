import { useLanguage } from "@/language.tsx";
import { Segments } from "@/ui/segments.tsx";

export type Reaches = "all" | "one";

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
  if (alike.length === 0) return null;
  return (
    <Segments
      label={t("samples.for")}
      value={value}
      options={[
        { value: "all", label: t("samples.for.all", { number: String(alike.length + 1) }) },
        { value: "one", label: t("samples.for.one") },
      ]}
      onChange={onChange}
      className="mt-2 w-fit"
    />
  );
}
