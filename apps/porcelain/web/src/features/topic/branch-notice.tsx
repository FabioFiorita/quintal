import { onAnotherBranch, type Topic } from "@porcelain/contracts";
import { useLanguage } from "@/language.tsx";
import { Notice } from "@/ui/notice.tsx";

export function BranchNotice({ topic }: { topic: Topic }) {
  const { t } = useLanguage();
  if (!onAnotherBranch(topic)) return null;
  const branch = topic.branch ?? topic.headSha.slice(0, 7);
  const current = topic.checkedOutBranch;
  return (
    <div className="shrink-0 px-3 pb-2 wide:pr-2 wide:pl-0">
      <Notice>
        <span className="font-semibold">
          {current ? t("branch.other", { current }) : t("branch.none")}
        </span>{" "}
        {t("branch.body", { branch })}
      </Notice>
    </div>
  );
}
