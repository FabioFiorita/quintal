import { dark, light, type ColorTokens } from "@hello/theme";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

function usePalette(): ColorTokens {
  return useColorScheme() === "dark" ? dark : light;
}

export function Screen({ children }: { children: ReactNode }) {
  const colors = usePalette();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.page }]}>
      <KeyboardAvoidingView style={styles.screen}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Heading({ children, primary }: { children: ReactNode; primary?: boolean }) {
  const colors = usePalette();
  return (
    <Text
      accessibilityRole="header"
      style={[primary ? styles.title : styles.heading, { color: colors.text }]}
    >
      {children}
    </Text>
  );
}

export function Card({ children }: { children: ReactNode }) {
  const colors = usePalette();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {children}
    </View>
  );
}

export function Field({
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

export function Button({
  label,
  busy,
  onPress,
  secondary,
}: {
  label: string;
  busy?: boolean;
  onPress: () => void;
  secondary?: boolean;
}) {
  const colors = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: secondary
            ? colors.surface
            : pressed
              ? colors["primary-hover"]
              : colors.primary,
          borderColor: secondary ? colors["input-border"] : colors.primary,
        },
      ]}
    >
      <Text style={[styles.label, { color: secondary ? colors.text : colors["on-primary"] }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Message({
  children,
  kind,
  action,
}: {
  children: ReactNode;
  kind: "loading" | "error" | "empty";
  action?: ReactNode;
}) {
  const colors = usePalette();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: kind === "error" ? colors["danger-surface"] : colors["surface-muted"],
          borderColor: colors.border,
        },
      ]}
    >
      {kind === "loading" && <ActivityIndicator color={colors.primary} />}
      <Text
        accessibilityRole={kind === "error" ? "alert" : "text"}
        accessibilityLiveRegion="polite"
        style={{ color: kind === "error" ? colors.danger : colors["text-muted"] }}
      >
        {children}
      </Text>
      {action}
    </View>
  );
}

export function Row({ children }: { children: ReactNode }) {
  const colors = usePalette();
  return (
    <Card>
      <Text style={[styles.row, { color: colors.text }]}>{children}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 20, paddingTop: 32, paddingBottom: 40, gap: 16 },
  title: { fontSize: 37, letterSpacing: -1.2, fontWeight: "800" },
  heading: { fontSize: 19, fontWeight: "700", marginTop: 8 },
  card: { padding: 15, borderRadius: 16, borderWidth: 1, gap: 12 },
  field: { gap: 6 },
  label: { fontSize: 15, fontWeight: "700" },
  input: { borderWidth: 1, borderRadius: 12, minHeight: 48, paddingHorizontal: 12, fontSize: 16 },
  button: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  row: { fontSize: 16, flexShrink: 1 },
});
