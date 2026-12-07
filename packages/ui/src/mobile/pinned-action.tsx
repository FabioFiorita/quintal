import { createContext, use, useSyncExternalStore } from "react";
import { View } from "react-native";
import { usePinnedAction } from "../ui/hooks/use-pinned-action.ts";
import { Button } from "./button.tsx";

export interface MainActionProps {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
}

export interface PinnedAction {
  show: (action: MainActionProps) => void;
  clear: () => void;
  current: () => MainActionProps | undefined;
  subscribe: (listener: () => void) => () => void;
}

export function createPinnedAction(): PinnedAction {
  let action: MainActionProps | undefined;
  const listeners = new Set<() => void>();
  const tell = () => {
    for (const listener of listeners) listener();
  };
  return {
    show: (next) => {
      action = next;
      tell();
    },
    clear: () => {
      action = undefined;
      tell();
    },
    current: () => action,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const PinnedActionContext = createContext<PinnedAction | null>(null);

export function MainAction(props: MainActionProps) {
  const pinned = use(PinnedActionContext);
  usePinnedAction(pinned, props);
  return pinned ? null : <Button {...props} />;
}

export function PinnedActionButton({ pinned }: { pinned: PinnedAction }) {
  const action = useSyncExternalStore(pinned.subscribe, pinned.current);
  return action ? <Button {...action} /> : <View aria-hidden className="min-h-12" />;
}
