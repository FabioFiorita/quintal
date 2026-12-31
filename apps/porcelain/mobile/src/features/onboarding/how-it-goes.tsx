import { howItGoes, type PorcelainOnboarding } from "@porcelain/client";
import type { RevealProps } from "@quintal/onboarding/mobile";
import { View } from "react-native";
import { Enter, GlyphMark, Text, useBeats, useLanguage } from "../../ui/index.ts";

export function HowItGoes({ answers }: RevealProps<PorcelainOnboarding>) {
  const { t } = useLanguage();
  const steps = howItGoes(t, answers);
  const shown = useBeats(steps.length, 450);
  return (
    <View>
      {steps.slice(0, shown).map(({ glyph, title, body }, index) => (
        <Enter key={glyph}>
          <View className="flex-row gap-4">
            <View className="items-center">
              <GlyphMark glyph={glyph} picked />
              {index < steps.length - 1 ? <View className="w-0.5 flex-1 bg-groove" /> : null}
            </View>
            <View className="flex-1 gap-0.5 pt-2.5 pb-6">
              <Text variant="label">{title}</Text>
              <Text variant="quiet">{body}</Text>
            </View>
          </View>
        </Enter>
      ))}
    </View>
  );
}
