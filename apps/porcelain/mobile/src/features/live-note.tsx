import { useLanguage } from "../language.ts";
import { Notice, Text } from "../ui/index.ts";
import { useLive } from "./live.ts";

export function LiveNote() {
  const { t } = useLanguage();
  if (useLive() !== "lost") return null;
  return (
    <Notice>
      <Text variant="quiet" live>
        {t("connection.lost")}
      </Text>
    </Notice>
  );
}
