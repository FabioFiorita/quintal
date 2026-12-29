import { onAnotherBranch, type Topic } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Notice, Text } from "../../ui/index.ts";

export function BranchNote({ topic }: { topic: Topic }) {
  const { t } = useLanguage();
  if (!onAnotherBranch(topic)) return null;
  const { checkedOutBranch, branch } = topic;
  return (
    <Notice
      title={checkedOutBranch ? t("branch.other", { current: checkedOutBranch }) : t("branch.none")}
    >
      <Text variant="quiet">{t("branch.body", { branch: branch ?? "" })}</Text>
    </Notice>
  );
}
