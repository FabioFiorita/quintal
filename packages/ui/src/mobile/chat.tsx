import { useRef, type ReactNode, type Ref } from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text as NativeText,
  View,
  type ScrollViewInstance,
  type TextInputInstance,
} from "react-native";
import { Button } from "./button.tsx";
import { IconButton } from "./icon-button.tsx";
import { Icon, type IconName } from "./icon.tsx";
import { KeyboardScreen } from "./keyboard-screen.tsx";
import { Pulse, useBeats, WaitingBar } from "./motion.tsx";
import { TextField } from "./text-field.tsx";
import { Text } from "./text.tsx";
import { readableWidth } from "./wide-screen.ts";

export function ChatScreen({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  const scroll = useRef<ScrollViewInstance>(null);
  const showLatest = () => scroll.current?.scrollToEnd({ animated: true });
  return (
    <KeyboardScreen footer={<View className={`${readableWidth} gap-3`}>{footer}</View>}>
      <ScrollView
        ref={scroll}
        className="flex-1"
        contentContainerClassName="px-4 pt-3 pb-6"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onContentSizeChange={showLatest}
        onLayout={showLatest}
      >
        <View className={`${readableWidth} gap-3`}>{children}</View>
      </ScrollView>
    </KeyboardScreen>
  );
}

export function FromApp({ mark, children }: { mark?: ReactNode; children: ReactNode }) {
  return (
    <View className="flex-row gap-2">
      <View aria-hidden className="w-8 pt-3">
        {mark}
      </View>
      <View className="flex-1 gap-2.5">{children}</View>
    </View>
  );
}

export function AppBubble({ mark, children }: { mark?: ReactNode; children: ReactNode }) {
  return (
    <FromApp mark={mark}>
      <View
        accessibilityLiveRegion="polite"
        className={`max-w-full self-start rounded-3xl bg-muted px-4 py-3 ${mark ? "rounded-tl-md" : ""}`}
      >
        {typeof children === "string" ? <Text>{children}</Text> : children}
      </View>
    </FromApp>
  );
}

export function PersonBubble({ children }: { children: string }) {
  return (
    <View className="max-w-[85%] self-end rounded-3xl rounded-br-md bg-primary px-4 py-3">
      <NativeText className="font-sans text-[17px] leading-[24px] text-primary-foreground">
        {children}
      </NativeText>
    </View>
  );
}

export function ThinkingBubble({
  mark,
  title,
  steps,
  expected,
}: {
  mark?: ReactNode;
  title: string;
  steps: readonly string[];
  expected: number;
}) {
  const step = useBeats(steps.length - 1, expected / Math.max(steps.length - 1, 1));
  return (
    <FromApp mark={mark}>
      <View
        accessibilityLiveRegion="polite"
        className="gap-3 rounded-3xl rounded-tl-md bg-muted px-4 py-4"
      >
        <Text variant="amount">{title}</Text>
        <View className="rounded-full bg-background">
          <WaitingBar label={title} expected={expected} />
        </View>
        <View className="flex-row items-center gap-2.5">
          <ActivityIndicator size="small" colorClassName="accent-selected" />
          <View className="flex-1">
            <Text variant="quiet">{steps[step] ?? title}</Text>
          </View>
        </View>
      </View>
    </FromApp>
  );
}

export function ListeningScreen({
  title,
  heard,
  footer,
}: {
  title: string;
  heard: string;
  footer: ReactNode;
}) {
  return (
    <KeyboardScreen footer={<View className={readableWidth}>{footer}</View>}>
      <View
        className="flex-1 items-center justify-center gap-6 px-8"
        accessibilityLiveRegion="polite"
      >
        <Pulse>
          <View className="size-32 items-center justify-center rounded-full bg-selected/15">
            <View className="size-20 items-center justify-center rounded-full bg-primary">
              <Icon name="mic" size={36} tone="onAction" />
            </View>
          </View>
        </Pulse>
        <Text variant="heading" center>
          {title}
        </Text>
        <Text variant="name" center>
          {heard}
        </Text>
      </View>
    </KeyboardScreen>
  );
}

export interface ChatAnswer {
  readonly label: string;
  readonly onPress: () => void;
}

export function ChatAnswers({ answers }: { answers: readonly ChatAnswer[] }) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {answers.map(({ label, onPress }) => (
        <Button key={label} kind="secondary" label={label} onPress={onPress} />
      ))}
    </View>
  );
}

export interface ChatAction extends ChatAnswer {
  readonly icon?: IconName;
  readonly disabled?: boolean;
  readonly loading?: boolean;
}

export function MessageField({
  ref,
  labels,
  text,
  placeholder,
  locked = false,
  onChange,
  onSend,
  onListen,
}: {
  ref?: Ref<TextInputInstance>;
  labels: { readonly message: string; readonly send: string; readonly speak: string };
  text: string;
  placeholder: string;
  locked?: boolean;
  onChange: (text: string) => void;
  onSend: () => void;
  onListen?: () => void;
}) {
  const ready = text.trim() !== "" && !locked;
  return (
    <View className="flex-row items-end rounded-[26px] border border-input bg-input/30 pr-1 pl-4">
      <View className="flex-1">
        <TextField
          ref={ref}
          label={labels.message}
          hideLabel
          lines="note"
          value={text}
          onChange={onChange}
          placeholder={placeholder}
          onSubmit={ready ? onSend : undefined}
        />
      </View>
      {onListen ? (
        <IconButton
          icon="mic"
          size="inset"
          tone="brand"
          label={labels.speak}
          disabled={locked}
          onPress={onListen}
        />
      ) : null}
      <IconButton
        icon="submit"
        size="inset"
        kind="primary"
        label={labels.send}
        disabled={!ready}
        onPress={onSend}
      />
    </View>
  );
}
