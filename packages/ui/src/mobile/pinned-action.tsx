import { use, useState, useSyncExternalStore, type ReactNode } from "react";
import { View } from "react-native";
import { usePinnedAction } from "../ui/hooks/use-pinned-action.ts";
import { Button } from "./button.tsx";
import {
  PinnedActionContext,
  type MainActionProps,
  type PinnedAction,
  type PinnedState,
} from "./pinned-context.ts";

export type { MainActionProps } from "./pinned-context.ts";

export function createPinnedAction(): PinnedAction {
  let state: PinnedState = { action: undefined, reserved: false };
  let holder: object | undefined;
  const listeners = new Set<() => void>();
  const tell = () => {
    for (const listener of listeners) listener();
  };
  return {
    show: (owner, action) => {
      holder = owner;
      state = { action, reserved: true };
      tell();
    },
    clear: (owner) => {
      if (holder !== owner) return;
      holder = undefined;
      state = { ...state, action: undefined };
      tell();
    },
    current: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function OutsidePinnedAction({ children }: { children: ReactNode }) {
  return <PinnedActionContext value={null}>{children}</PinnedActionContext>;
}

export function MainAction(props: MainActionProps) {
  const pinned = use(PinnedActionContext);
  const [owner] = useState(() => ({}));
  usePinnedAction(pinned, owner, props);
  return pinned ? null : <Button {...props} />;
}

export function PinnedFooter({
  pinned,
  around,
}: {
  pinned: PinnedAction;
  around: (button: ReactNode) => ReactNode;
}) {
  const { action, reserved } = useSyncExternalStore(pinned.subscribe, pinned.current);
  if (action) return around(<Button {...action} />);
  return reserved ? around(<View aria-hidden className="min-h-12" />) : null;
}
