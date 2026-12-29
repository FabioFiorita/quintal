import { ScrollView, View } from "react-native";
import { Words } from "./words.tsx";

const mostLines = 12;

export function QuotedCode({ code }: { code: string }) {
  const lines = code.replaceAll("\t", "    ").split("\n");
  return (
    <ScrollView
      horizontal
      contentInsetAdjustmentBehavior="automatic"
      showsHorizontalScrollIndicator={false}
      className="grow-0 rounded-lg bg-sunk"
      contentContainerClassName="px-3 py-2"
    >
      <View>
        <Words size="tiny" face="mono" selectable>
          {lines.slice(0, mostLines).join("\n")}
        </Words>
        {lines.length > mostLines ? (
          <Words size="tiny" face="mono" tone="quiet">
            …
          </Words>
        ) : null}
      </View>
    </ScrollView>
  );
}
