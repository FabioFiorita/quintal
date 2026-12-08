import { useRef, useState, type ReactNode } from "react";
import { View, type HostInstance, type ScrollViewInstance } from "react-native";
import { useRevealProblems, type FormSizes } from "../ui/hooks/use-reveal-problems.ts";
import { ProblemSpotsContext, type ProblemSpots } from "./form-problems.ts";
import { KeyboardFooterScreen } from "./keyboard-screen.tsx";
import { createPinnedAction, PinnedActionButton, PinnedActionContext } from "./pinned-action.tsx";
import { readableWidth } from "./wide-screen.ts";

export function ActionScreen({
  children,
  header,
  failedSaves = 0,
}: {
  children: ReactNode;
  header?: ReactNode;
  failedSaves?: number;
}) {
  const scroll = useRef<ScrollViewInstance>(null);
  const content = useRef<HostInstance>(null);
  const sizes = useRef<FormSizes>({ content: 0, viewport: 0 });
  const [spots] = useState<ProblemSpots>(() => new Set());
  const [pinned] = useState(createPinnedAction);
  useRevealProblems(failedSaves, scroll, content, spots, sizes);
  return (
    <KeyboardFooterScreen
      scrollRef={scroll}
      sizesRef={sizes}
      header={header ? <View className={readableWidth}>{header}</View> : undefined}
      footer={
        <View className={readableWidth}>
          <PinnedActionButton pinned={pinned} />
        </View>
      }
    >
      <View ref={content} className={`${readableWidth} gap-5`}>
        <ProblemSpotsContext value={spots}>
          <PinnedActionContext value={pinned}>{children}</PinnedActionContext>
        </ProblemSpotsContext>
      </View>
    </KeyboardFooterScreen>
  );
}
