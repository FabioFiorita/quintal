import { Text } from "@quintal/ui/mobile";
import { View } from "react-native";

const mostLines = 12;

export function QuotedCode({ code }: { code: string }) {
  const lines = code.replaceAll("\t", "    ").split("\n");
  return (
    <View className="rounded-lg bg-muted px-3 py-2">
      <Text variant="code" selectable>
        {lines.slice(0, mostLines).join("\n")}
      </Text>
      {lines.length > mostLines ? <Text variant="code">…</Text> : null}
    </View>
  );
}
