import type { ReactNode } from "react";

const still = { value: 0 };
const methods = { close() {}, openLeft() {}, openRight() {}, reset() {} };

export default function ReanimatedSwipeable({
  children,
  renderRightActions,
}: {
  children?: ReactNode;
  renderRightActions?: (
    progress: typeof still,
    translation: typeof still,
    swipeable: typeof methods,
  ) => ReactNode;
}) {
  return (
    <div>
      {children}
      {renderRightActions?.(still, still, methods)}
    </div>
  );
}
