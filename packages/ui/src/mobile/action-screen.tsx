import { useRef, useState, type ReactNode } from "react";
import { View, type HostInstance, type ScrollViewInstance } from "react-native";
import { useRevealProblems, type FormSizes } from "../ui/hooks/use-reveal-problems.ts";
import { ProblemSpotsContext, RevealProblemsContext, type ProblemSpots } from "./form-problems.ts";
import {
  BottomBar,
  closeKeyboard,
  HomeIndicatorRoom,
  KeyboardFooterScreen,
  useKeyboardHeight,
} from "./keyboard-screen.tsx";
import { createPinnedAction, PinnedFooter } from "./pinned-action.tsx";
import { PinnedActionContext } from "./pinned-context.ts";
import { useContentHeightSheet, useInsideSheet } from "./stack-options.tsx";
import { readableWidth, useWideScreen } from "./wide-screen.ts";

export function ActionScreen({
  children,
  header,
  scrollKey,
  failedSaves = 0,
}: {
  children: ReactNode;
  header?: ReactNode;
  scrollKey?: string | number;
  failedSaves?: number;
}) {
  const scroll = useRef<ScrollViewInstance>(null);
  const content = useRef<HostInstance>(null);
  const sizes = useRef<FormSizes>({ content: 0, viewport: 0 });
  const [spots] = useState<ProblemSpots>(() => new Set());
  const [pinned] = useState(createPinnedAction);
  const contentHeight = useContentHeightSheet();
  const insideSheet = useInsideSheet();
  const underFields = useWideScreen() && !insideSheet;
  const width = underFields ? "w-full max-w-lg self-center" : readableWidth;
  const keyboardHeight = useKeyboardHeight();
  const [asked, setAsked] = useState(0);
  const [showProblems] = useState(() => async () => {
    await closeKeyboard();
    setAsked((times) => times + 1);
  });
  const contentLaidOut = useRevealProblems(
    failedSaves + asked,
    scroll,
    content,
    spots,
    sizes,
    keyboardHeight,
  );
  const buttonsUnderFields = underFields ? (
    <PinnedFooter pinned={pinned} around={(button) => <View className="pt-1">{button}</View>} />
  ) : null;
  const fields = (
    <View ref={content} className={`${width} gap-5`}>
      <ProblemSpotsContext value={spots}>
        <RevealProblemsContext value={showProblems}>
          <PinnedActionContext value={pinned}>{children}</PinnedActionContext>
        </RevealProblemsContext>
      </ProblemSpotsContext>
      {buttonsUnderFields}
    </View>
  );
  const footer = underFields ? null : (
    <PinnedFooter
      pinned={pinned}
      around={(button) => (
        <BottomBar>
          <View className={readableWidth}>{button}</View>
        </BottomBar>
      )}
    />
  );
  if (contentHeight) {
    return (
      <View className="grow justify-between bg-background">
        <View className="px-5 pt-1 pb-2">{fields}</View>
        {footer}
        <HomeIndicatorRoom />
      </View>
    );
  }
  return (
    <KeyboardFooterScreen
      scrollRef={scroll}
      sizesRef={sizes}
      onContentLaidOut={contentLaidOut}
      scrollKey={scrollKey}
      header={header ? <View className={width}>{header}</View> : undefined}
      footer={footer}
    >
      {fields}
    </KeyboardFooterScreen>
  );
}
