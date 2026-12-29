import type { Topic } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Notice, Pill, Text } from "../../ui/index.ts";
import { useArchiving } from "../archive.ts";

export function ArchivedNote({ topic }: { topic: Topic }) {
  const { t } = useLanguage();
  const { archived, working, failed, does, icon, change } = useArchiving(topic);
  if (!archived) return null;
  return (
    <Notice
      actions={
        <Pill
          icon={icon}
          label={failed ? t("app.retry") : does}
          loading={working}
          onPress={change}
        />
      }
    >
      <Text variant="quiet" live>
        {t("archive.done")}
      </Text>
    </Notice>
  );
}
