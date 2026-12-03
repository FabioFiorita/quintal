import { TextInput, View } from "react-native";
import { useCSSVariable } from "uniwind";
import { Text } from "./text.tsx";

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  onSubmit,
  error,
  keyboard = "default",
  autoFocus = false,
  hideLabel = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  error?: string;
  keyboard?: "default" | "decimal" | "number";
  autoFocus?: boolean;
  hideLabel?: boolean;
}) {
  const quiet = useCSSVariable("--color-text-quiet");
  return (
    <View className="gap-1.5">
      {hideLabel ? null : <Text variant="label">{label}</Text>}
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={typeof quiet === "string" ? quiet : undefined}
        onSubmitEditing={onSubmit}
        submitBehavior={onSubmit ? "submit" : "blurAndSubmit"}
        returnKeyType={onSubmit ? "done" : "default"}
        keyboardType={
          keyboard === "decimal"
            ? "numbers-and-punctuation"
            : keyboard === "number"
              ? "number-pad"
              : "default"
        }
        autoFocus={autoFocus}
        className={`min-h-12 rounded-control border bg-control px-4 font-sans text-[17px] text-text ${error ? "border-danger" : "border-hairline"}`}
      />
      {error ? <Text variant="error">{error}</Text> : null}
    </View>
  );
}
