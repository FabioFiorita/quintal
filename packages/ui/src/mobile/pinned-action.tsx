import { use, useState, useSyncExternalStore, type ReactNode } from "react";
import { View } from "react-native";
import { usePinnedAction } from "../ui/hooks/use-pinned-action.ts";
import { Button } from "./button.tsx";
import {
  PinnedActionContext,
  type MainActionProps,
  type PinnedAction,
  type PinnedSlot,
  type PinnedState,
} from "./pinned-context.ts";

export type { MainActionProps } from "./pinned-context.ts";

export function createPinnedAction(): PinnedAction {
  let state: PinnedState = { main: undefined, secondary: undefined, reserved: false };
  const holders = new Map<PinnedSlot, object>();
  const listeners = new Set<() => void>();
  const tell = () => {
    for (const listener of listeners) listener();
  };
  return {
    show: (owner, slot, action) => {
      holders.set(slot, owner);
      state = { ...state, [slot]: action, reserved: true };
      tell();
    },
    clear: (owner, slot) => {
      if (holders.get(slot) !== owner) return;
      holders.delete(slot);
      state = { ...state, [slot]: undefined };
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

function usePinned(slot: PinnedSlot, props: MainActionProps) {
  const pinned = use(PinnedActionContext);
  const [owner] = useState(() => ({}));
  usePinnedAction(pinned, owner, slot, props);
  return pinned !== null;
}

export function MainAction(props: MainActionProps) {
  return usePinned("main", props) ? null : <Button {...props} />;
}

export function SecondaryAction(props: MainActionProps) {
  return usePinned("secondary", props) ? null : <Button kind="secondary" {...props} />;
}

export function PinnedFooter({
  pinned,
  around,
}: {
  pinned: PinnedAction;
  around: (buttons: ReactNode) => ReactNode;
}) {
  const { main, secondary, reserved } = useSyncExternalStore(pinned.subscribe, pinned.current);
  if (main || secondary) {
    return around(
      <View className="gap-3">
        {main ? <Button {...main} /> : null}
        {secondary ? <Button kind="secondary" {...secondary} /> : null}
      </View>,
    );
  }
  return reserved ? around(<View aria-hidden className="min-h-12" />) : null;
}
