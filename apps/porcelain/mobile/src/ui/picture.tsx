import { useState } from "react";
import { Image, View } from "react-native";
import { ScopedVariables, withUniwind } from "uniwind";

const Photo = withUniwind(Image);

const looks = {
  thumbnail: "size-14 rounded-lg border border-border bg-sunk",
  fit: "w-full rounded-xl border border-border bg-sunk aspect-[var(--ratio)]",
} as const;

export function Picture({
  src,
  label,
  look,
}: {
  src: string | undefined;
  label: string;
  look: keyof typeof looks;
}) {
  const [ratio, setRatio] = useState(16 / 10);
  if (!src) return <View className="size-14 rounded-lg border border-border bg-sunk" />;
  return (
    <ScopedVariables variables={{ "--ratio": ratio }}>
      <Photo
        source={{ uri: src }}
        accessibilityLabel={label}
        accessible={label !== ""}
        resizeMode={look === "fit" ? "contain" : "cover"}
        onLoad={({ nativeEvent: { source } }) => {
          if (source.height > 0) setRatio(source.width / source.height);
        }}
        className={looks[look]}
      />
    </ScopedVariables>
  );
}
