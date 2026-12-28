import type { ReactNode } from "react";
import { View as NativeView } from "react-native";

const layouts = {
  stack: "",
  row: "flex-row items-center",
  top: "flex-row items-start",
  wrap: "flex-row flex-wrap items-center",
} as const;

const gaps = {
  none: "",
  tight: "gap-1",
  small: "gap-2",
  regular: "gap-3",
  large: "gap-5",
} as const;
const pads = { none: "", side: "px-3", all: "px-4 py-3" } as const;
const grounds = {
  none: "",
  sunk: "rounded-xl bg-sunk",
  amber: "rounded-xl bg-amber-soft",
} as const;

export function View({
  layout = "stack",
  gap = "none",
  pad = "none",
  ground = "none",
  fill = false,
  shown = true,
  children,
}: {
  layout?: keyof typeof layouts;
  gap?: keyof typeof gaps;
  pad?: keyof typeof pads;
  ground?: keyof typeof grounds;
  fill?: boolean;
  shown?: boolean;
  children?: ReactNode;
}) {
  return (
    <NativeView
      className={`${layouts[layout]} ${gaps[gap]} ${pads[pad]} ${grounds[ground]} ${fill ? "flex-1" : ""} ${shown ? "" : "hidden"}`}
    >
      {children}
    </NativeView>
  );
}

export function Pane({ children }: { children: ReactNode }) {
  return (
    <NativeView className="flex-1 overflow-hidden rounded-t-[14px] border-x border-t border-border bg-paper">
      {children}
    </NativeView>
  );
}
