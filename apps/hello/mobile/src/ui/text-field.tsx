import { StyleSheet, Text, TextInput, View } from "react-native";
import { usePalette } from "./palette.ts";

export function TextField({
  label,
  value,
  error,
  onChange,
  submit,
}: {
  label: string;
  value: string;
  error?: string;
  onChange: (text: string) => void;
  submit: () => void;
}) {
  const colors = usePalette();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error}
        autoCapitalize="words"
        onChangeText={onChange}
        value={value}
        returnKeyType="done"
        onSubmitEditing={submit}
        style={[
          styles.input,
          { borderColor: error ? colors.danger : colors["input-border"], color: colors.text },
        ]}
      />
      {error && (
        <Text accessibilityRole="alert" style={{ color: colors.danger }}>
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 15, fontWeight: "700" },
  input: { borderWidth: 1, borderRadius: 12, minHeight: 48, paddingHorizontal: 12, fontSize: 16 },
});
