import type { ReactNode } from "react";
import { View } from "react-native";
import { Words } from "./words.tsx";

export function Quiet({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children?: ReactNode;
}) {
  return (
    <View className="flex-1 items-center justify-center gap-2 px-8 py-14">
      <Words size="large" face="heading" center heading>
        {title}
      </Words>
      {body ? (
        <Words tone="quiet" center>
          {body}
        </Words>
      ) : null}
      {children ? <View className="mt-3 gap-3">{children}</View> : null}
    </View>
  );
}
