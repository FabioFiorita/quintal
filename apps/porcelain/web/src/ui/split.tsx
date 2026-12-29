import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@quintal/ui/shadcn/resizable";
import type { ReactNode } from "react";

export const Split = ({
  label,
  left,
  right,
}: {
  label: string;
  left: ReactNode;
  right: ReactNode;
}) => (
  <ResizablePanelGroup>
    <ResizablePanel defaultSize={45} minSize={34} maxSize={62}>
      {left}
    </ResizablePanel>
    <ResizableHandle aria-label={label} />
    <ResizablePanel>{right}</ResizablePanel>
  </ResizablePanelGroup>
);
