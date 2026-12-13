import { useState, type ReactNode } from "react";

const still = { get: () => 0 };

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
    swipeable: { close: () => void },
  ) => ReactNode;
}) {
  const [progress, setProgress] = useState(0);
  const handle = (node: HTMLDivElement | null) => {
    if (node !== null) Object.assign(node, { swipeTo: setProgress });
  };
  return (
    <div
      ref={handle}
      data-testid="swipe-row"
      data-drag-from-left={dragOffsetFromLeft}
      data-drag-from-right={dragOffsetFromRight}
    >
      {children}
      {renderRightActions?.({ get: () => progress }, still, {
        close: () => setProgress(0),
      })}
    </div>
  );
}
