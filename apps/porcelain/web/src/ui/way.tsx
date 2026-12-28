import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@quintal/ui/shadcn/item";
import type { ReactElement, ReactNode } from "react";
import { ChevronRightIcon } from "./icons.ts";

export const Way = ({
  link,
  icon,
  title,
  body,
}: {
  link: ReactElement;
  icon: ReactNode;
  title: string;
  body: string;
}) => (
  <Item variant="outline" size="sm" render={link} className="group rounded-lg bg-raised">
    <ItemMedia variant="icon" className="text-muted-foreground">
      {icon}
    </ItemMedia>
    <ItemContent>
      <ItemTitle className="line-clamp-none">{title}</ItemTitle>
      <ItemDescription className="line-clamp-none">{body}</ItemDescription>
    </ItemContent>
    <ItemActions>
      <ChevronRightIcon
        aria-hidden="true"
        className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
      />
    </ItemActions>
  </Item>
);
