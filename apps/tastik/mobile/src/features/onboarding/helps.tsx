import type { AccountProps } from "@quintal/onboarding/mobile";
import { helpsTitle, helpsWith, helpWords, type TastikOnboarding } from "@tastik/client";
import { View } from "react-native";
import { Card, Icon, Text, useLanguage } from "../../ui/index.ts";

export function HowTastikHelps({ answers }: Pick<AccountProps<TastikOnboarding>, "answers">) {
  const { t } = useLanguage();
  const words = helpWords(t);
  return (
    <Card>
      <Text variant="label">{helpsTitle(t, answers)}</Text>
      <View className="gap-2 pt-1">
        {helpsWith(answers).map((line) => (
          <View key={line} className="flex-row items-start gap-3">
            <Icon name="check" tone="quiet" />
            <View className="flex-1">
              <Text>{words[line]}</Text>
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}
