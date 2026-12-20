import {
  createChange,
  createReorder,
  definePrimitive,
  type ChangeDetails,
  type ReorderDraft,
  type ReorderMessage,
} from "@ui-sdk/core";
import { createParts } from "@ui-sdk/react/primitive";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";
import { GripVerticalIcon } from "./icons.ts";

type ReorderListOptions = {
  order?: readonly string[];
  defaultOrder?: readonly string[];
  onOrderChange?: (
    order: string[],
    details: ChangeDetails<"drag" | "move-key" | "imperative">,
  ) => void;
  label?: (key: string) => string | undefined;
  message?: (message: ReorderMessage) => string;
};

const reorderList = definePrimitive({
  name: "reorder-list",
  options: {
    order: "list",
    defaultOrder: "list",
    onOrderChange: "callback",
    label: "callback",
    message: "callback",
  },
  controlled: ["order"],
  state: (options: ReorderListOptions): { order: string[]; moving: ReorderDraft | null } => ({
    order: [...(options.order ?? options.defaultOrder ?? [])],
    moving: null,
  }),
  sync: (options) => (options.order === undefined ? {} : { order: [...options.order] }),
  api: (context) => {
    const change = createChange(context);
    const reorder = createReorder(context, {
      slot: "item",
      key: "order",
      draft: "moving",
      set: (value, details) => change("order", value, details),
      preview: true,
      label: (key) => context.options().label?.(key),
      ...(context.options().message === undefined
        ? {}
        : { message: (moved: ReorderMessage) => context.options().message?.(moved) ?? "" }),
    });
    return { reorder };
  },
  slots: (slot) => ({
    root: slot<{}, { order: string[] }>({
      state: (state, { api }) => ({ order: api.reorder.order(state) }),
    }),
    item: slot<{ value: string }>({
      props: { value: "string" },
      attrs: (state, part) => ({
        "data-moving": part.api.reorder.moving(state, part.key) ? "" : undefined,
        "data-dragging": part.api.reorder.dragging(state, part.key) ? "" : undefined,
      }),
      bind: (element, part) => part.api.reorder.bind(element, part),
    }),
    handle: slot<{ value: string }>({
      props: { value: "string" },
      on: {
        keydown: (event, { api, key }) => {
          api.reorder.keydown(event, key);
        },
        pointerdown: (event, { api, key }) => api.reorder.pointerdown(event, key),
      },
    }),
  }),
});

const Parts = createParts(reorderList, { root: "ul", item: "li", handle: "button" });

export type ReorderListMessage = ReorderMessage;

export function ReorderList({
  order,
  label,
  message,
  onOrderChange,
  className,
  children,
}: {
  order: readonly string[];
  label: (key: string) => string;
  message: (moved: ReorderListMessage) => string;
  onOrderChange: (order: string[]) => void;
  className?: string;
  children: (draft: { order: string[] }) => ReactNode;
}) {
  return (
    <Parts.Root
      className={className}
      order={order}
      onOrderChange={onOrderChange}
      label={label}
      message={message}
    >
      {children}
    </Parts.Root>
  );
}

export function ReorderItem({ className, ...props }: ComponentProps<typeof Parts.Item>) {
  return (
    <Parts.Item
      className={cn(
        "bg-card data-dragging:opacity-35 data-moving:rounded-xl data-moving:ring-2 data-moving:ring-ring data-drag-preview:cursor-grabbing data-drag-preview:shadow-lg",
        className,
      )}
      {...props}
    />
  );
}

export function ReorderHandle({
  value,
  label,
  hint,
}: {
  value: string;
  label: string;
  hint: string;
}) {
  return (
    <Parts.Handle
      value={value}
      type="button"
      aria-label={label}
      aria-describedby={hint}
      className="-ml-2 flex size-8 flex-none cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <GripVerticalIcon className="size-4" />
    </Parts.Handle>
  );
}
