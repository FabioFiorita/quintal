import { openRequestedPages } from "@quintal/apple/mobile";
import { appLinkTo, useWhileMounted } from "@quintal/ui/mobile";

export function OpenRequestedPages({
  appLink,
  onOpen,
}: {
  appLink: string;
  onOpen?: (path: string) => void;
}) {
  useWhileMounted(() =>
    openRequestedPages((path) => {
      onOpen?.(path);
      return appLinkTo(appLink, path);
    }),
  );
  return null;
}
