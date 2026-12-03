import { createLink, type LinkComponent } from "@tanstack/react-router";
import type { AnchorHTMLAttributes, Ref } from "react";

function Anchor({
  ref,
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { ref?: Ref<HTMLAnchorElement> }) {
  return (
    <a
      ref={ref}
      {...props}
      className="inline-flex min-h-12 items-center rounded-control bg-action px-4.5 text-[16px] leading-none font-semibold text-on-action transition-[scale] duration-150 active:scale-95"
    >
      {children}
    </a>
  );
}

const CreatedLink = createLink(Anchor);

export const LinkButton: LinkComponent<typeof Anchor> = (props) => <CreatedLink {...props} />;
