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
    <ResizableHandle
      aria-label={label}
      className="w-2 rounded-full bg-transparent transition-colors hover:bg-edge/60 focus-visible:bg-edge"
    />
    <ResizablePanel>{right}</ResizablePanel>
  </ResizablePanelGroup>
);
