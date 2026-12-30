import { useComputerWith } from "@porcelain/client";
import { useLanguage } from "@/language.tsx";
import { Notice } from "@/ui/notice.tsx";

export function ComputerNotice({ projectId }: { projectId: string }) {
  const { t } = useLanguage();
  const computer = useComputerWith(projectId);
  if (computer?.online !== false) return null;
  return (
    <div className="shrink-0 border-b p-2">
      <Notice>
        <span className="font-semibold">{t("computer.off", { name: computer.name })}</span>{" "}
        {t("computer.off.body")}
      </Notice>
    </div>
  );
}
