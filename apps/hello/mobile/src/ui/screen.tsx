import type { ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { usePalette } from "./palette.ts";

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

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 20, paddingTop: 32, paddingBottom: 40, gap: 16 },
});
