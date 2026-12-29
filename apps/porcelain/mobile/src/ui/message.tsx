import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { Words } from "./words.tsx";

export function Message({
  mine = false,
  name,
  when,
  children,
}: {
  mine?: boolean;
  name: string;
  when: string;
  children: string;
}) {
  const head = (
    <View className="flex-row items-baseline gap-2">
      <Words size="small" face="strong">
        {name}
      </Words>
      <Words size="tiny" tone="quiet">
        {when}
      </Words>
    </View>
  );
  if (mine) {
    return (
      <View className="max-w-[88%] items-end gap-1 self-end">
        {head}
        <View className="rounded-2xl bg-pick px-3.5 py-2.5">
          <Words selectable>{children}</Words>
        </View>
      </View>
    );
  }
  return (
    <View accessibilityLiveRegion="polite" className="gap-1">
      {head}
      <Coded>{children}</Coded>
    </View>
  );
}

function Coded({ children }: { children: string }): ReactNode {
  return (
    <Words selectable>
      {children.split(/`([^`\n]+)`/).map((part, index) =>
        index % 2 ? (
          <Text key={index} className="bg-pick font-mono text-[14px]">
            {part}
          </Text>
        ) : (
          part
        ),
      )}
    </Words>
  );
}
