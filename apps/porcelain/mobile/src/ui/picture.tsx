import { Image, View } from "react-native";
import { withUniwind } from "uniwind";

const Photo = withUniwind(Image);
const look = "size-14 rounded-lg border border-border bg-muted";

export function Picture({ src }: { src: string | undefined }) {
  if (!src) return <View className={look} />;
  return <Photo source={{ uri: src }} accessible={false} resizeMode="cover" className={look} />;
}
