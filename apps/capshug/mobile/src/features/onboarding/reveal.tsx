import type { RevealProps } from "@quintal/onboarding/mobile";
import { View } from "react-native";
import { Text, useLanguage } from "../../ui/index.ts";
import type { FirstRunFlow } from "./flow.ts";

type Trouble = RevealProps<FirstRunFlow>["answers"]["trouble"][number];

const features = [
  { answers: "times", title: "onboarding.revealToday", detail: "onboarding.revealTodayDetail" },
  { answers: "stock", title: "onboarding.revealPacks", detail: "onboarding.revealPacksDetail" },
  {
    answers: "forgetting",
    title: "onboarding.revealReminders",
    detail: "onboarding.revealRemindersDetail",
  },
] as const satisfies readonly { answers: Trouble; title: string; detail: string }[];

export function RevealRoutine({ answers }: RevealProps<FirstRunFlow>) {
  const { t } = useLanguage();
  const trouble = answers.trouble[0] ?? "forgetting";
  const ordered = [
    ...features.filter((feature) => feature.answers === trouble),
    ...features.filter((feature) => feature.answers !== trouble),
  ];
  return (
    <View className="gap-3">
      <Text>{t(`onboarding.reveal.${trouble}`)}</Text>
      {answers.medicines[0] === "caregiver" ? <Text>{t("onboarding.revealCaregiver")}</Text> : null}
      {ordered.map((feature) => (
        <View
          key={feature.title}
          className="gap-0.5 rounded-2xl border border-border bg-card px-4 py-3"
        >
          <Text variant="label">{t(feature.title)}</Text>
          <Text variant="quiet">{t(feature.detail)}</Text>
        </View>
      ))}
    </View>
  );
}
