import { useLanguage } from "../../language.tsx";

export function AddedBy({ name, className }: { name: string | undefined; className?: string }) {
  const { t } = useLanguage();
  if (name === undefined) return null;
  return <span className={className}>{t("sharing.addedBy", { name })}</span>;
}
