import { useList, useSession } from "@tastik/client";
import type { Item } from "@tastik/contracts";
import { useLanguage } from "../../language.tsx";

export function AddedBy({ item, className }: { item: Item; className?: string }) {
  const { t } = useLanguage();
  const list = useList(item.listId).data;
  const me = useSession().data?.account.id;
  if (!list?.shared || item.addedBy === null || item.addedBy === me) return null;
  const member = list.members.find((entry) => entry.id === item.addedBy);
  if (!member) return null;
  return (
    <span className={className}>{t("sharing.addedBy", { name: member.name || member.email })}</span>
  );
}
