import type { ReactNode } from "react";
import { TextInput, View, type TextInputProps } from "react-native";
import { useCSSVariable } from "uniwind";
import { LinkLook } from "./text-link.tsx";
import { Text } from "./text.tsx";

const keyboards = {
  default: {},
  url: { keyboardType: "url", autoCapitalize: "none", autoCorrect: false },
  decimal: { keyboardType: "numbers-and-punctuation" },
  number: { keyboardType: "number-pad" },
  email: {
    keyboardType: "email-address",
    autoCapitalize: "none",
    autoCorrect: false,
    autoComplete: "email",
    textContentType: "emailAddress",
  },
  accountEmail: {
    keyboardType: "email-address",
    autoCapitalize: "none",
    autoCorrect: false,
    autoComplete: "username",
    textContentType: "username",
  },
  password: {
    secureTextEntry: true,
    autoCapitalize: "none",
    autoCorrect: false,
    autoComplete: "current-password",
    textContentType: "password",
  },
  authenticatorCode: {
    keyboardType: "number-pad",
    autoComplete: "one-time-code",
    textContentType: "oneTimeCode",
  },
  authenticatorOrBackupCode: {
    autoCapitalize: "none",
    autoCorrect: false,
    autoComplete: "one-time-code",
    textContentType: "oneTimeCode",
  },
  newPassword: {
    secureTextEntry: true,
    autoCapitalize: "none",
    autoCorrect: false,
    autoComplete: "new-password",
    textContentType: "newPassword",
  },
} as const satisfies Record<string, TextInputProps>;

const lineStyles = {
  one: { multiline: false, shape: "rounded-4xl" },
  wrap: { multiline: true, shape: "rounded-4xl py-3" },
  paragraph: { multiline: true, shape: "min-h-24 rounded-2xl py-3" },
} as const;

type Lines = keyof typeof lineStyles;

type Keyboard = keyof typeof keyboards;

export type TextFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  error?: string;
  autoFocus?: boolean;
  hideLabel?: boolean;
  lines?: Lines;
  trailing?: ReactNode;
} & (
  | {
      keyboard: "password";
      forgotPassword?: { readonly label: string; readonly onPress: () => void };
    }
  | { keyboard?: Exclude<Keyboard, "password">; forgotPassword?: never }
);

function returnKey(lines: Lines, onSubmit: (() => void) | undefined) {
  if (lines === "paragraph")
    return { submitBehavior: "newline", returnKeyType: "default" } as const;
  return { submitBehavior: onSubmit ? "submit" : "blurAndSubmit", returnKeyType: "done" } as const;
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  onSubmit,
  error,
  keyboard = "default",
  autoFocus = false,
  hideLabel = false,
  lines = "one",
  trailing,
  forgotPassword,
}: TextFieldProps) {
  const quiet = useCSSVariable("--color-muted-foreground");
  return (
    <View className="gap-1.5">
      {hideLabel ? null : <Text variant="label">{label}</Text>}
      <View className="justify-center">
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={typeof quiet === "string" ? quiet : undefined}
          onSubmitEditing={onSubmit}
          {...returnKey(lines, onSubmit)}
          {...keyboards[keyboard]}
          autoFocus={autoFocus}
          multiline={lineStyles[lines].multiline}
          className={`min-h-12 border ${lineStyles[lines].shape} bg-input/30 pl-4 ${trailing ? "pr-12" : "pr-4"} font-sans text-[17px] text-foreground ${error ? "border-destructive" : "border-input"}`}
        />
        {trailing ? <View className="absolute right-1 flex-row">{trailing}</View> : null}
      </View>
      {error ? <Text variant="error">{error}</Text> : null}
      {forgotPassword ? (
        <View className="-mr-3 mt-0.5 items-end">
          <LinkLook label={forgotPassword.label} onPress={forgotPassword.onPress} padded />
        </View>
      ) : null}
    </View>
  );
}
