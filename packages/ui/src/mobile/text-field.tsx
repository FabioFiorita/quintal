import { useState, type ReactNode, type Ref, type RefObject } from "react";
import {
  Text as NativeText,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from "react-native";
import { useKeepRoomAboveKeyboard } from "./keyboard-room.ts";
import { noteGrowsByItself } from "./note-height";
import { LinkLook } from "./text-link.tsx";
import { Text } from "./text.tsx";
import { useThemeColors } from "./theme-colors.ts";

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
  note: { multiline: true, shape: "max-h-28 py-3" },
  letter: { multiline: true, shape: "max-h-44 py-3" },
  wrap: { multiline: true, shape: "rounded-4xl py-3" },
  paragraph: { multiline: true, shape: "min-h-24 rounded-2xl py-3" },
} as const;

type Lines = keyof typeof lineStyles;

type Keyboard = keyof typeof keyboards;

const fieldGap = 20;

const problemGap = 6;

type TextFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  error?: string;
  answers?: ReactNode;
  autoFocus?: boolean;
  hideLabel?: boolean;
  lines?: Lines;
  trailing?: ReactNode;
  ref?: Ref<TextInputInstance>;
  next?: RefObject<TextInputInstance | null>;
  keepRoom?: boolean;
  onAccessibilityEscape?: () => void;
  onFocusChange?: (focused: boolean) => void;
} & (
  | {
      keyboard: "password";
      forgotPassword?: { readonly label: string; readonly onPress: () => void };
    }
  | { keyboard?: Exclude<Keyboard, "password">; forgotPassword?: never }
);

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  onSubmit,
  error,
  answers,
  keyboard = "default",
  autoFocus = false,
  hideLabel = false,
  lines = "one",
  trailing,
  forgotPassword,
  ref,
  next,
  keepRoom = false,
  onAccessibilityEscape,
  onFocusChange,
}: TextFieldProps) {
  const [quiet] = useThemeColors(["--color-muted-foreground"]);
  const [focused, setFocused] = useState(false);
  const [height, setHeight] = useState(0);
  useKeepRoomAboveKeyboard(keepRoom && height > 0 ? height + fieldGap : 0);
  const framedOutside = lines === "note" || lines === "letter";
  const sizeFromValue = framedOutside && !noteGrowsByItself;
  const frame = framedOutside
    ? ""
    : `border bg-input/30 ${error ? "border-destructive" : "border-input"}`;
  const sides = framedOutside ? "" : `pl-4 ${trailing ? "pr-12" : "pr-4"}`;
  const box = `min-h-12 ${frame} ${lineStyles[lines].shape} ${sides} font-sans text-[17px] text-foreground`;
  const changeFocus = (now: boolean) => {
    setFocused(now);
    onFocusChange?.(now);
  };
  return (
    <View className="gap-1.5" onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      {hideLabel ? null : <Text variant="label">{label}</Text>}
      <View className="justify-center">
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          onAccessibilityEscape={onAccessibilityEscape}
          value={value}
          onChangeText={onChange}
          onFocus={() => changeFocus(true)}
          onBlur={() => changeFocus(false)}
          placeholder={placeholder}
          placeholderTextColor={quiet}
          {...returnKey(lines, onSubmit, next)}
          {...keyboards[keyboard]}
          autoFocus={autoFocus}
          multiline={lineStyles[lines].multiline}
          className={sizeFromValue ? `${box} absolute inset-0` : box}
        />
        {sizeFromValue ? (
          <NativeText aria-hidden pointerEvents="none" className={`${box} opacity-0`}>
            {value}
          </NativeText>
        ) : null}
        {trailing ? <View className="absolute right-1 flex-row">{trailing}</View> : null}
      </View>
      {error ? <FieldProblem text={error} answers={answers} focused={focused} /> : null}
      {forgotPassword ? (
        <View className="-mr-3 mt-0.5 items-end">
          <LinkLook label={forgotPassword.label} onPress={forgotPassword.onPress} padded />
        </View>
      ) : null}
    </View>
  );
}

function returnKey(
  lines: Lines,
  onSubmit: (() => void) | undefined,
  next: RefObject<TextInputInstance | null> | undefined,
) {
  if (lines === "paragraph" || lines === "letter")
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
    returnKeyType: onSubmit && lines === "note" ? "send" : "done",
    onSubmitEditing: onSubmit,
  } as const;
}

function FieldProblem({
  text,
  answers,
  focused,
}: {
  text: string;
  answers: ReactNode;
  focused: boolean;
}) {
  const [height, setHeight] = useState(0);
  useKeepRoomAboveKeyboard(focused && height > 0 ? height + problemGap : 0);
  return (
    <View className="gap-2" onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      <Text variant="error">{text}</Text>
      {answers}
    </View>
  );
}
