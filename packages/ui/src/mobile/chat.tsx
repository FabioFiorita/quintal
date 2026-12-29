import { createContext, use, useRef, type ReactNode, type Ref, type RefObject } from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text as NativeText,
  View,
  type HostInstance,
  type ScrollViewInstance,
  type TextInputInstance,
} from "react-native";
import { useWhenReady } from "../ui/hooks/use-when-ready.ts";
import { Button } from "./button.tsx";
import { IconButton } from "./icon-button.tsx";
import { Icon, type IconName } from "./icon.tsx";
import { closeKeyboard, KeyboardScreen, useHeaderOverlap } from "./keyboard-screen.tsx";
import { Pulse, useBeats, WaitingBar } from "./motion.tsx";
import { TextField } from "./text-field.tsx";
import { Text } from "./text.tsx";
import { readableWidth } from "./wide-screen.ts";

const ReadingStart = createContext<{
  view: RefObject<HostInstance | null>;
  onMove: (top: number) => void;
} | null>(null);

export function ChatScreen({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  const scroll = useRef<ScrollViewInstance>(null);
  const readFrom = useRef<HostInstance>(null);
  const place = useRef({ content: 0, viewport: 0, readFrom: 0, atTop: true });
  const headerHeight = useHeaderOverlap();
  const showLatest = (moved: Partial<typeof place.current>) => {
    place.current = { ...place.current, ...moved };
    const { content, viewport, atTop } = place.current;
    const end = Math.max(-headerHeight, content - viewport);
    const y = readFrom.current ? Math.min(end, place.current.readFrom - headerHeight) : end;
    place.current.atTop = y <= -headerHeight;
    if (atTop && place.current.atTop) return;
    scroll.current?.scrollTo({ y, animated: true });
  };
  return (
    <KeyboardScreen footer={<View className={`${readableWidth} gap-3`}>{footer}</View>}>
      <ScrollView
        ref={scroll}
        className="flex-1"
        contentContainerClassName="px-4 pt-3 pb-6"
        contentInsetAdjustmentBehavior="automatic"
        scrollToOverflowEnabled
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onContentSizeChange={(_width, content) => showLatest({ content })}
        onLayout={({ nativeEvent }) => showLatest({ viewport: nativeEvent.layout.height })}
      >
        <View className={`${readableWidth} gap-3`}>
          <ReadingStart value={{ view: readFrom, onMove: (top) => showLatest({ readFrom: top }) }}>
            {children}
          </ReadingStart>
        </View>
      </ScrollView>
    </KeyboardScreen>
  );
}

export function ReadFromHere() {
  const start = use(ReadingStart);
  return (
    <View
      ref={start?.view}
      collapsable={false}
      className="-mb-3"
      onLayout={({ nativeEvent }) => start?.onMove(nativeEvent.layout.y)}
    />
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
        className={`max-w-[94%] self-start rounded-3xl bg-muted px-4 py-3 ${mark ? "rounded-tl-md" : ""}`}
      >
        {typeof children === "string" ? <Text fill>{children}</Text> : children}
      </View>
    </FromApp>
  );
}

export function PersonBubble({ children }: { children: string }) {
  useWhenReady("said", () => void closeKeyboard());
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
  useWhenReady("thinking", () => void closeKeyboard());
  const step = useBeats(steps.length - 1, expected / Math.max(steps.length - 1, 1));
  return (
    <FromApp mark={mark}>
      <View
        accessibilityLiveRegion="polite"
        className="gap-3 rounded-3xl rounded-tl-md bg-muted px-4 py-4"
      >
        <Text variant="amount">{title}</Text>
        <WaitingBar label={title} expected={expected} onMuted />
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
  sending = false,
  returnKey = "send",
  onChange,
  onSend,
  onListen,
}: {
  ref?: Ref<TextInputInstance>;
  labels: { readonly message: string; readonly send: string; readonly speak?: string };
  text: string;
  placeholder: string;
  locked?: boolean;
  sending?: boolean;
  returnKey?: "send" | "newLine";
  onChange: (text: string) => void;
  onSend: () => void;
  onListen?: () => void;
}) {
  const ready = text.trim() !== "" && !locked && !sending;
  return (
    <View className="flex-row items-end rounded-[26px] border border-input bg-input/30 pr-1 pl-4">
      <View className="flex-1">
        <TextField
          ref={ref}
          label={labels.message}
          hideLabel
          lines={returnKey === "send" ? "note" : "letter"}
          value={text}
          onChange={onChange}
          placeholder={placeholder}
          onSubmit={ready ? onSend : undefined}
        />
      </View>
      {onListen && labels.speak ? (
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
        loading={sending}
        onPress={onSend}
      />
    </View>
  );
}
