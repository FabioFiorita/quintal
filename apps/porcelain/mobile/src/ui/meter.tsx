import { View } from "react-native";
import { ScopedVariables } from "uniwind";

export function Meter({
  value,
  most,
  label,
  size,
}: {
  value: number;
  most: number;
  label: string;
  size?: boolean;
}) {
  return (
    <ScopedVariables
      variables={{ "--filled": `${most === 0 ? 0 : Math.round((value / most) * 100)}%` }}
    >
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={label}
        className="h-2 overflow-hidden rounded-[3px] bg-groove"
      >
        <View
          className={
            size
              ? "h-full w-[var(--filled)] bg-muted-foreground"
              : "h-full w-[var(--filled)] bg-celadon"
          }
        />
      </View>
    </ScopedVariables>
  );
}
