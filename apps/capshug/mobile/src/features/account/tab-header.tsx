import { useAccountAction } from "@quintal/auth/mobile";
import { HeaderActions, useWideScreen, type HeaderAction } from "../../ui/index.ts";

export function TabHeader({ actions = [] }: { actions?: readonly HeaderAction[] }) {
  const wide = useWideScreen();
  const account = useAccountAction();
  return (
    <>
      <HeaderActions side="left" actions={wide ? [] : [account]} />
      <HeaderActions actions={wide ? [account, ...actions] : actions} />
    </>
  );
}
