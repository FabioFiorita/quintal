import { useState, type ReactNode, type Ref, type RefObject } from "react";
import { TextInput, View, type TextInputInstance, type TextInputProps } from "react-native";
import { useCSSVariable } from "uniwind";
import { useKeepRoomAboveKeyboard } from "./keyboard-room.ts";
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

const fieldGap = 20;

const problemGap = 6;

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
  ref?: Ref<TextInputInstance>;
  next?: RefObject<TextInputInstance | null>;
  waiting?: boolean;
} & (
  | {
      keyboard: "password";
      forgotPassword?: { readonly label: string; readonly onPress: () => void };
    }
  | { keyboard?: Exclude<Keyboard, "password">; forgotPassword?: never }
);

function returnKey(
  lines: Lines,
  onSubmit: (() => void) | undefined,
  next: RefObject<TextInputInstance | null> | undefined,
) {
  if (lines === "paragraph")
    return {
      submitBehavior: "newline",
      returnKeyType: "default",
      onSubmitEditing: onSubmit,
    } as const;
  if (next) {
    return {
      submitBehavior: "submit",
      returnKeyType: "next",
      onSubmitEditing: () => (next.current ? next.current.focus() : onSubmit?.()),
    } as const;
  }
  return {
    submitBehavior: onSubmit ? "submit" : "blurAndSubmit",
    returnKeyType: "done",
    onSubmitEditing: onSubmit,
  } as const;
}

function WaitingField({ label, box }: { label: ReactNode; box: string }) {
  const [height, setHeight] = useState(0);
  useKeepRoomAboveKeyboard(height > 0 ? height + fieldGap : 0);
  return (
    <View
      aria-hidden
      pointerEvents="none"
      className="gap-1.5 opacity-0"
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
    >
      {label}
      <View className={box} />
    </View>
  );
}

function FieldProblem({ text, focused }: { text: string; focused: boolean }) {
  const [height, setHeight] = useState(0);
  useKeepRoomAboveKeyboard(focused && height > 0 ? height + problemGap : 0);
  return (
    <View onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      <Text variant="error">{text}</Text>
    </View>
  );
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
  ref,
  next,
  waiting = false,
}: TextFieldProps) {
  const quiet = useCSSVariable("--color-muted-foreground");
  const [focused, setFocused] = useState(false);
  const labelText = hideLabel ? null : <Text variant="label">{label}</Text>;
  const box = `min-h-12 border ${lineStyles[lines].shape} bg-input/30 pl-4 ${trailing ? "pr-12" : "pr-4"} font-sans text-[17px] text-foreground ${error ? "border-destructive" : "border-input"}`;
  if (waiting) return <WaitingField label={labelText} box={box} />;
  return (
    <View className="gap-1.5">
      {labelText}
      <View className="justify-center">
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          value={value}
          onChangeText={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          placeholderTextColor={typeof quiet === "string" ? quiet : undefined}
          {...returnKey(lines, onSubmit, next)}
          {...keyboards[keyboard]}
          autoFocus={autoFocus}
          multiline={lineStyles[lines].multiline}
          className={box}
        />
        {trailing ? <View className="absolute right-1 flex-row">{trailing}</View> : null}
      </View>
      {error ? <FieldProblem text={error} focused={focused} /> : null}
      {forgotPassword ? (
        <View className="-mr-3 mt-0.5 items-end">
          <LinkLook label={forgotPassword.label} onPress={forgotPassword.onPress} padded />
        </View>
      ) : null}
    </View>
  );
}
