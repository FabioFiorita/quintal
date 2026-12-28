import { useLiveUpdates } from "@porcelain/client";
import { useLanguage } from "../language.ts";
import { queries } from "../machine.ts";
import { Glyph, View, Words } from "../ui/index.ts";

export function LiveNote() {
  const { t } = useLanguage();
  if (useLiveUpdates(queries) !== "lost") return null;
  return (
    <View layout="row" gap="small" pad="all">
      <Glyph name="unplug" tone="amber" />
      <Words size="small" tone="amber" live>
        {t("connection.lost")}
      </Words>
    </View>
  );
}
