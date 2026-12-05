import type { Item, ListDetail } from "@tastik/contracts";
import { useLanguage } from "../../language.tsx";

export function addedByName(list: ListDetail, item: Item, me: string | undefined) {
  if (!list.shared || item.addedBy === null || item.addedBy === me) return undefined;
  const member = list.members.find((entry) => entry.id === item.addedBy);
  return member ? member.name || member.email : undefined;
}

export function AddedBy({ name, className }: { name: string | undefined; className?: string }) {
  const { t } = useLanguage();
  if (name === undefined) return null;
  return <span className={className}>{t("sharing.addedBy", { name })}</span>;
}
