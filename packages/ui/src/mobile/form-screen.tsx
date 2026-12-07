import { useRef, useState, type ReactNode } from "react";
import { ScrollView, View, type HostInstance, type ScrollViewInstance } from "react-native";
import { useRevealProblems } from "../ui/hooks/use-reveal-problems.ts";
import { ProblemSpotsContext, type ProblemSpots } from "./form-problems.ts";
import { FixedHeader, KeyboardFooterScreen, KeyboardScreen } from "./keyboard-screen.tsx";
import { createPinnedAction, PinnedActionButton, PinnedActionContext } from "./pinned-action.tsx";
import { readableWidth } from "./wide-screen.ts";

export function FormScreen({
  children,
  failedSaves = 0,
  pinsMainAction = false,
  header,
}: {
  children: ReactNode;
  failedSaves?: number;
  pinsMainAction?: boolean;
  header?: ReactNode;
}) {
  const scroll = useRef<ScrollViewInstance>(null);
  const content = useRef<HostInstance>(null);
  const [spots] = useState<ProblemSpots>(() => new Set());
  const [pinned] = useState(() => (pinsMainAction ? createPinnedAction() : null));
  useRevealProblems(failedSaves, scroll, content, spots);
  const fields = (
    <View ref={content} className={`${readableWidth} gap-5`}>
      <ProblemSpotsContext value={spots}>
        <PinnedActionContext value={pinned}>{children}</PinnedActionContext>
      </ProblemSpotsContext>
    </View>
  );
  const top = header ? <View className={readableWidth}>{header}</View> : undefined;
  if (pinned) {
    return (
      <KeyboardFooterScreen
        scrollRef={scroll}
        header={top}
        footer={
          <View className={readableWidth}>
            <PinnedActionButton pinned={pinned} />
          </View>
        }
      >
        {fields}
      </KeyboardFooterScreen>
    );
  }
  return (
    <KeyboardScreen scrollAdjustsOnIos>
      {top ? <FixedHeader>{top}</FixedHeader> : null}
      <ScrollView
        ref={scroll}
        className="flex-1"
        contentContainerClassName="px-5 pt-5 pb-10"
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
      >
        {fields}
      </ScrollView>
    </KeyboardScreen>
  );
}
