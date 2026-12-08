import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { AppleLogo, GoogleLogo } from "./brand-logos.tsx";

const looks = {
  apple: {
    box: "bg-foreground active:opacity-80",
    label: "text-background",
    spinner: "accent-background",
    logo: () => <AppleLogo colorClassName="accent-background" />,
  },
  google: {
    box: "border border-border bg-input/30 active:bg-muted",
    label: "text-foreground",
    spinner: "accent-foreground",
    logo: () => <GoogleLogo />,
  },
} as const;

export type SignInProvider = keyof typeof looks;

export function ProviderButton({
  provider,
  label,
  onPress,
  disabled = false,
  working = false,
}: {
  provider: SignInProvider;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  working?: boolean;
}) {
  const look = looks[provider];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy: working }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-12 flex-row items-center justify-center gap-2 rounded-4xl px-5 ${look.box} ${disabled ? "opacity-50" : ""}`}
    >
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {working ? <ActivityIndicator colorClassName={look.spinner} /> : look.logo()}
      </View>
      <Text className={`font-sans text-[17px] font-semibold ${look.label}`}>{label}</Text>
    </Pressable>
  );
}
