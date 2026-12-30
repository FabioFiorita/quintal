import { Pressable, Text as NativeText } from "react-native";

export function PickerButton({
  label,
  text,
  empty,
  error,
  onPress,
}: {
  label: string;
  text: string;
  empty: boolean;
  error: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityValue={{ text }}
      onPress={onPress}
      className={`min-h-12 flex-1 justify-center rounded-4xl border bg-input/30 px-4 active:bg-muted ${error ? "border-destructive" : "border-input"}`}
    >
      <NativeText
        numberOfLines={1}
        adjustsFontSizeToFit
        className={`font-sans text-[17px] ${empty ? "text-muted-foreground" : "text-foreground"}`}
      >
        {text}
      </NativeText>
    </Pressable>
  );
}
