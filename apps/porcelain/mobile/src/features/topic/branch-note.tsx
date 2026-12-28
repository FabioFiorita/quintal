import { onAnotherBranch, type Topic } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Note, View, Words } from "../../ui/index.ts";

export function BranchNote({ topic }: { topic: Topic }) {
  const { t } = useLanguage();
  if (!onAnotherBranch(topic)) return null;
  const { checkedOutBranch, branch } = topic;
  return (
    <View pad="all">
      <Note>
        <Words size="small" face="strong">
          {checkedOutBranch ? t("branch.other", { current: checkedOutBranch }) : t("branch.none")}
        </Words>
        <Words size="small">{t("branch.body", { branch: branch ?? "" })}</Words>
      </Note>
    </View>
  );
}
