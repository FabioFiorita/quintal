import { createContext } from "react";

export interface MainActionProps {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  waiting?: boolean;
}

export type PinnedSlot = "main" | "secondary";

export interface PinnedState {
  main: MainActionProps | undefined;
  secondary: MainActionProps | undefined;
  reserved: boolean;
}

export interface PinnedAction {
  show: (owner: object, slot: PinnedSlot, action: MainActionProps) => void;
  clear: (owner: object, slot: PinnedSlot) => void;
  current: () => PinnedState;
  subscribe: (listener: () => void) => () => void;
}

export const PinnedActionContext = createContext<PinnedAction | null>(null);

export const inlineMainActionMessage =
  "A screen's main action goes in MainAction, not a primary Button in the screen's content. ActionScreen pins MainAction at the bottom, above the safe area and just above the keyboard, so people always see Save, Add or Continue however long the form is; the owner asked for this in both apps after Add, Save and Continue sat in the middle of a sheet or below the fold. Replace the Button with MainAction (same label, onPress, disabled and loading), or give it kind=\"secondary\" when it isn't the screen's main action.";
