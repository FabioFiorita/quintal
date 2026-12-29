import { useLanguage } from "../language.ts";
import { Glyph, View, Words } from "../ui/index.ts";
import { useLive } from "./live.ts";

export function LiveNote() {
  const { t } = useLanguage();
  if (useLive() !== "lost") return null;
  return (
    <View layout="row" gap="small" pad="all">
      <Glyph name="unplug" tone="amber" />
      <Words size="small" tone="amber" live>
        {t("connection.lost")}
      </Words>
    </View>
  );
}
