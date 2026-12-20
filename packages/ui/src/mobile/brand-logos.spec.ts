import { Children, isValidElement, type ReactNode } from "react";
import { expect, test, vi } from "vitest";
import { GoogleLogo } from "./brand-logos.tsx";

vi.mock("react-native-svg", () => ({
  default: "Svg",
  ClipPath: "ClipPath",
  Defs: "Defs",
  G: "G",
  LinearGradient: "LinearGradient",
  Path: "Path",
  RadialGradient: "RadialGradient",
  Stop: "Stop",
}));
vi.mock("uniwind", () => ({ withUniwind: (component: unknown) => component }));

const offsetReactNativeSvgReads = /^\d+(?:\.\d+)?$/;

function stopOffsets(node: ReactNode): string[] {
  return Children.toArray(node).flatMap((child) => {
    if (!isValidElement<{ offset?: string; children?: ReactNode }>(child)) return [];
    if (child.type === "Stop") return [String(child.props.offset)];
    return stopOffsets(child.props.children);
  });
}

test("the Google logo's gradient offsets are numbers react-native-svg can read", () => {
  const offsets = stopOffsets(GoogleLogo({}));
  expect(offsets).toContain("0.231");
  expect(offsets.filter((offset) => !offsetReactNativeSvgReads.test(offset))).toEqual([]);
});
