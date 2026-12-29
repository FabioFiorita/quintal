import { Stack } from "expo-router";
import { Fragment } from "react";
import type { SelectionAction, SelectionBarProps } from "./selection-bar.types.ts";

const symbols = {
  complete: "checkmark.circle",
  reopen: "arrow.uturn.backward",
  tag: "tag",
  duplicate: "plus.square.on.square",
  delete: "trash",
} as const satisfies Record<SelectionAction["icon"], string>;

export function SelectionBar({ actions }: SelectionBarProps) {
  return (
    <Stack.Toolbar placement="bottom">
      {actions.map((action, index) => (
        <Fragment key={action.icon}>
          {index > 0 ? <Stack.Toolbar.Spacer /> : null}
          {"menu" in action ? (
            <Stack.Toolbar.Menu icon={symbols[action.icon]} accessibilityLabel={action.label}>
              {action.menu.flatMap(({ options }) =>
                options.map(({ label, onPress }) => (
                  <Stack.Toolbar.MenuAction key={label} onPress={onPress}>
                    {label}
                  </Stack.Toolbar.MenuAction>
                )),
              )}
            </Stack.Toolbar.Menu>
          ) : (
            <Stack.Toolbar.Button
              icon={symbols[action.icon]}
              accessibilityLabel={action.label}
              onPress={action.onPress}
            />
          )}
        </Fragment>
      ))}
    </Stack.Toolbar>
  );
}
