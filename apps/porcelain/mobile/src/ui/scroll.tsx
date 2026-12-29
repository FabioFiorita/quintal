import {
  HomeIndicatorRoom,
  readableWidth,
  useHeaderOverlap,
  usePullToRefresh,
  useWhenReady,
} from "@quintal/ui/mobile";
import { createContext, useContext, useRef, type ReactNode } from "react";
import {
  Platform,
  ScrollView,
  View,
  type ScrollViewInstance,
  type ViewInstance,
} from "react-native";

const Reveal = createContext<(part: ViewInstance) => void>(() => undefined);
const besideEdge = 8;

export function Scroll({
  refresh,
  children,
}: {
  refresh?: () => Promise<unknown>;
  children: ReactNode;
}) {
  const list = useRef<ScrollViewInstance>(null);
  const content = useRef<ViewInstance>(null);
  const seen = useRef({ top: 0, height: 0 });
  const hiddenTop = useHeaderOverlap();
  const show = (y: number, height: number) => {
    const { top, height: room } = seen.current;
    const above = y - besideEdge - hiddenTop;
    const below = y + height + besideEdge - room;
    if (y < top + hiddenTop) list.current?.scrollTo({ y: Math.max(-hiddenTop, above) });
    else if (below > top) list.current?.scrollTo({ y: Math.min(above, below) });
  };
  const reveal = (part: ViewInstance) => {
    if (content.current)
      part.measureLayout(content.current, (_x, y, _width, height) => show(y, height));
  };
  return (
    <ScrollView
      ref={list}
      onLayout={({ nativeEvent }) => {
        seen.current.height = nativeEvent.layout.height;
      }}
      onScroll={({ nativeEvent }) => {
        seen.current.top = nativeEvent.contentOffset.y;
      }}
      scrollEventThrottle={32}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      refreshControl={usePullToRefresh(refresh)}
      className="flex-1 bg-background"
    >
      <View ref={content} collapsable={false} className={`${readableWidth} gap-5 px-4 pt-3 pb-6`}>
        <Reveal value={reveal}>{children}</Reveal>
      </View>
      {Platform.OS === "android" ? <HomeIndicatorRoom /> : null}
    </ScrollView>
  );
}

export function Revealed({ on, children }: { on: boolean; children: ReactNode }) {
  const reveal = useContext(Reveal);
  const was = useRef(on);
  const part = useRef<ViewInstance>(null);
  useWhenReady(on, () => {
    if (on && part.current) reveal(part.current);
  });
  return (
    <View
      ref={part}
      onLayout={() => {
        if (on && !was.current && part.current) reveal(part.current);
        was.current = on;
      }}
    >
      {children}
    </View>
  );
}
