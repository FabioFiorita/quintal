import { ClockAlert } from "lucide-react-native";
import { Text, View } from "react-native";
import { withUniwind } from "uniwind";

const LateClock = withUniwind(ClockAlert);

export function LateTime({ label, time, detail }: { label: string; time: string; detail: string }) {
  return (
    <View
      accessible
      accessibilityLabel={detail ? `${label} · ${detail}` : label}
      className="flex-row items-center gap-1"
    >
      <LateClock size={16} strokeWidth={2.25} colorClassName="accent-running-low" />
      <Text
        textBreakStrategy="balanced"
        lineBreakStrategyIOS="push-out"
        className="min-w-0 shrink font-sans text-[15px] leading-[21px] text-muted-foreground"
      >
        <Text className="font-semibold text-running-low">{time}</Text>
        {detail ? ` · ${detail}` : null}
      </Text>
    </View>
  );
}
