import { Pressable, Text, View } from "react-native";
import { AppleLogo, GoogleLogo } from "./brand-logos.tsx";
import { ButtonSpinner, pressState } from "./button.tsx";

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
  loading = false,
}: {
  provider: SignInProvider;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const look = looks[provider];
  const press = pressState({ loading, disabled });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={press.accessibilityState}
      disabled={press.disabled}
      onPress={onPress}
      className={`min-h-12 flex-row items-center justify-center gap-2 rounded-4xl px-5 ${look.box} ${press.dimmed}`}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className={press.content}
      >
        {look.logo()}
      </View>
      <Text className={`font-sans text-[17px] font-semibold ${look.label} ${press.content}`}>
        {label}
      </Text>
      {loading ? <ButtonSpinner colorClassName={look.spinner} /> : null}
    </Pressable>
  );
}
