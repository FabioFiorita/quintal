import { useRouter, type Href } from "expo-router";
import { Linking, Pressable, Text } from "react-native";

export function LinkLook({
  label,
  accessibilityLabel,
  onPress,
  padded,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  padded: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={padded ? undefined : 8}
      onPress={onPress}
      className={padded ? "px-3 py-2" : "self-start"}
    >
      <Text numberOfLines={1} className="font-sans text-[15px] text-muted-foreground underline">
        {label}
      </Text>
    </Pressable>
  );
}

export type TextLinkProps = {
  readonly label: string;
  readonly accessibilityLabel?: string;
} & ({ readonly href: Href & string } | { readonly url: string });

export function TextLink(props: TextLinkProps) {
  const router = useRouter();
  return (
    <LinkLook
      label={props.label}
      accessibilityLabel={props.accessibilityLabel}
      padded={false}
      onPress={() => {
        if ("url" in props) void Linking.openURL(props.url);
        else router.navigate(props.href);
      }}
    />
  );
}
