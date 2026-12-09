import { ClockAlert } from "lucide-react-native";
import { Text, View } from "react-native";
import { withUniwind } from "uniwind";

const LateClock = withUniwind(ClockAlert);

export function LateTime({ label, time }: { label: string; time: string }) {
  return (
    <View accessible accessibilityLabel={label} className="flex-row items-center gap-1">
      <LateClock size={16} strokeWidth={2.25} colorClassName="accent-running-low" />
      <Text className="font-sans text-[15px] leading-[21px] font-semibold text-running-low">
        {time}
      </Text>
    </View>
  );
}
