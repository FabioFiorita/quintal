import { View } from "react-native";
import { MedicineMark, Text, useLanguage, Viewfinder } from "../../ui/index.ts";

function MedicineBox() {
  const { t } = useLanguage();
  return (
    <View className="flex-row" style={{ transform: [{ rotate: "-4deg" }] }}>
      <View className="w-3 rounded-l-xl bg-primary" />
      <View className="w-52 gap-2.5 rounded-r-xl border border-l-0 border-border bg-card p-4">
        <Text variant="heading" largestScale={1}>
          {t("onboarding.welcome.first")}
        </Text>
        <View className="flex-row items-end justify-between">
          <View className="rounded-md bg-primary px-2.5 py-1">
            <Text variant="action" largestScale={1}>
              {t("onboarding.welcome.firstDetail")}
            </Text>
          </View>
          <MedicineMark form="pill" color="violet" />
        </View>
      </View>
    </View>
  );
}

export function PhotoGuide() {
  const { t } = useLanguage();
  return (
    <View className="gap-6 pt-4">
      <View aria-hidden className="items-center rounded-3xl bg-selected/10 p-6">
        <View className="h-52 items-center justify-center self-stretch">
          <Viewfinder />
          <MedicineBox />
        </View>
      </View>
      <View className="gap-2">
        <Text variant="heading" center>
          {t("aiAdd.photoGuide")}
        </Text>
        <Text variant="quiet" center>
          {t("aiAdd.photoGuideDetail")}
        </Text>
      </View>
    </View>
  );
}
