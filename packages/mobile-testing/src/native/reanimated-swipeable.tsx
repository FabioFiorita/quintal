import type { ReactNode } from "react";

const still = { value: 0 };
const methods = { close() {}, openLeft() {}, openRight() {}, reset() {} };

export default function ReanimatedSwipeable({
  children,
  renderRightActions,
  dragOffsetFromLeft = 10,
  dragOffsetFromRight = -10,
}: {
  children?: ReactNode;
  dragOffsetFromLeft?: number;
  dragOffsetFromRight?: number;
  renderRightActions?: (
    progress: typeof still,
    translation: typeof still,
    swipeable: typeof methods,
  ) => ReactNode;
}) {
  return (
    <div
      data-testid="swipe-row"
      data-drag-from-left={dragOffsetFromLeft}
      data-drag-from-right={dragOffsetFromRight}
    >
      {children}
      {renderRightActions?.(still, still, methods)}
    </div>
  );
}
