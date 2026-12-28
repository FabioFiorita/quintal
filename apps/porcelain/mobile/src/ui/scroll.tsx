import { readableWidth, usePullToRefresh, useWhenReady } from "@quintal/ui/mobile";
import { createContext, useContext, useRef, type ReactNode } from "react";
import {
  Platform,
  ScrollView,
  View,
  type ScrollViewInstance,
  type ViewInstance,
} from "react-native";
import { BottomRoom } from "./room.tsx";

const Reveal = createContext<(part: ViewInstance) => void>(() => undefined);
const besideEdge = 8;

export function Scroll({
  refresh,
  tight = false,
  paper = false,
  children,
}: {
  refresh?: () => Promise<unknown>;
  tight?: boolean;
  paper?: boolean;
  children: ReactNode;
}) {
  const list = useRef<ScrollViewInstance>(null);
  const content = useRef<ViewInstance>(null);
  const seen = useRef({ top: 0, height: 0 });
  const show = (y: number, height: number) => {
    const { top, height: room } = seen.current;
    const above = y - besideEdge;
    const below = y + height + besideEdge - room;
    if (y < top) list.current?.scrollTo({ y: Math.max(0, above) });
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
      className={`flex-1 ${paper ? "bg-paper" : "bg-background"}`}
    >
      <View
        ref={content}
        collapsable={false}
        className={`${readableWidth} ${tight ? "gap-3 px-3 pt-3 pb-8" : "gap-6 px-4 pt-3 pb-8"}`}
      >
        <Reveal value={reveal}>{children}</Reveal>
      </View>
      {Platform.OS === "android" ? <BottomRoom /> : null}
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
