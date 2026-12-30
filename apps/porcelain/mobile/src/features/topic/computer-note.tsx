import { useComputerWith } from "@porcelain/client";
import { useLanguage } from "../../language.ts";
import { Notice, Text } from "../../ui/index.ts";

export function ComputerNote({ projectId }: { projectId: string }) {
  const { t } = useLanguage();
  const computer = useComputerWith(projectId);
  if (computer?.online !== false) return null;
  return (
    <Notice title={t("computer.off", { name: computer.name })}>
      <Text variant="quiet">{t("computer.off.body")}</Text>
    </Notice>
  );
}
