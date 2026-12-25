import {
  createChange,
  createTransfer,
  definePrimitive,
  type ChangeDetails,
  type TransferDraft,
  type TransferLists,
  type TransferMessage,
} from "@ui-sdk/core";
import { createParts } from "@ui-sdk/react/primitive";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

type BoardOptions = {
  lists?: TransferLists;
  defaultLists?: TransferLists;
  onListsChange?: (
    lists: TransferLists,
    details: ChangeDetails<"drag" | "move-key" | "imperative">,
  ) => void;
  order?: readonly string[];
  listLabel?: (list: string) => string | undefined;
  message?: (message: TransferMessage) => string;
};

const board = definePrimitive({
  name: "board",
  options: {
    lists: "value",
    defaultLists: "value",
    onListsChange: "callback",
    order: "list",
    listLabel: "callback",
    message: "callback",
  },
  controlled: ["lists"],
  state: (options: BoardOptions): { lists: TransferLists; moving: TransferDraft | null } => ({
    lists: options.lists ?? options.defaultLists ?? {},
    moving: null,
  }),
  sync: (options) => (options.lists === undefined ? {} : { lists: options.lists }),
  api: (context) => {
    const change = createChange(context);
    const transfer = createTransfer(context, {
      key: "lists",
      draft: "moving",
      set: (value, details) => change("lists", value, details),
      order: () => [...(context.options().order ?? Object.keys(context.store.get().lists))],
      listLabel: (list) => context.options().listLabel?.(list),
      ...(context.options().message === undefined
        ? {}
        : { message: (moved: TransferMessage) => context.options().message?.(moved) ?? "" }),
    });
    return { transfer };
  },
  slots: (slot) => ({
    root: slot<{}, { lists: TransferLists }>({
      state: (state, { api }) => ({ lists: api.transfer.lists(state) }),
    }),
    column: slot<{ value: string }>({
      props: { value: "string" },
      attrs: (_state, part) => ({ "data-column": part.key }),
      bind: (element, { api, key }) => api.transfer.bindList(element, key),
    }),
    card: slot<{ value: string }>({
      props: { value: "string" },
      attrs: (state, part) => ({
        tabindex: "0",
        "data-moving": part.api.transfer.moving(state, part.key) ? "" : undefined,
        "data-dragging": part.api.transfer.dragging(state, part.key) ? "" : undefined,
      }),
      on: {
        keydown: (event, { api, key }) => {
          api.transfer.keydown(event, key);
        },
        pointerdown: (event, { api, key }) => api.transfer.pointerdown(event, key),
      },
      bind: (element, { api, key }) => api.transfer.bindItem(element, key),
    }),
  }),
});

const Parts = createParts(board, { root: "div", column: "ul", card: "li" });

export type BoardLists = TransferLists;
export type BoardMessage = TransferMessage;

export function Board({
  lists,
  order,
  listLabel,
  message,
  onListsChange,
  className,
  children,
}: {
  lists: BoardLists;
  order: readonly string[];
  listLabel: (list: string) => string;
  message: (moved: BoardMessage) => string;
  onListsChange: (lists: BoardLists) => void;
  className?: string;
  children: (draft: { lists: BoardLists }) => ReactNode;
}) {
  return (
    <Parts.Root
      className={cn(
        "grid flex-1 gap-2 max-lg:auto-cols-[78%] max-lg:grid-flow-col max-lg:snap-x max-lg:snap-mandatory max-lg:overflow-x-auto max-lg:overscroll-x-contain max-lg:pb-1 max-lg:[scrollbar-width:none] lg:grid-cols-3",
        className,
      )}
      lists={lists}
      onListsChange={onListsChange}
      order={order}
      listLabel={listLabel}
      message={message}
    >
      {children}
    </Parts.Root>
  );
}

export function BoardColumn({
  value,
  title,
  titleId,
  children,
}: {
  value: string;
  title: string;
  titleId: string;
  children: ReactNode;
}) {
  return (
    <section className="flex snap-start flex-col">
      <h3 id={titleId} className="mb-1.5 pl-1 text-sm font-medium text-muted-foreground">
        {title}
      </h3>
      <Parts.Column
        value={value}
        aria-labelledby={titleId}
        className="grid min-h-40 flex-1 content-start gap-1.5 rounded-lg bg-muted p-1.5"
      >
        {children}
      </Parts.Column>
    </section>
  );
}

export function BoardCard({
  value,
  label,
  hint,
  arriving,
  open,
  detail,
  children,
  className,
  ...props
}: Omit<ComponentProps<typeof Parts.Card>, "value" | "children"> & {
  value: string;
  label: string;
  hint: string;
  arriving?: boolean;
  open?: { label: string; onOpen: () => void };
  detail?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Parts.Card
      {...props}
      value={value}
      aria-describedby={hint}
      className={cn(
        "group flex min-h-12 cursor-grab touch-pan-x touch-pan-y items-center gap-1 rounded-md bg-card px-3 py-2 text-card-foreground ring-1 ring-foreground/10 select-none [-webkit-touch-callout:none] data-dragging:opacity-35 data-moving:ring-2 data-moving:ring-ring data-drag-preview:-rotate-[1.5deg] data-drag-preview:cursor-grabbing data-drag-preview:shadow-lg",
        arriving && "animate-arrive",
        className,
      )}
    >
      <div className="grid min-w-0 flex-1 justify-items-start gap-1">
        {open === undefined ? (
          <span>{label}</span>
        ) : (
          <button
            type="button"
            aria-label={open.label}
            onClick={open.onOpen}
            className="w-full text-left outline-none focus-visible:underline"
          >
            <span className="block wrap-anywhere">{label}</span>
          </button>
        )}
        {detail}
      </div>
      {children}
      <span
        aria-hidden="true"
        className="-my-2 -mr-3 hidden w-9 flex-none touch-none self-stretch bg-[radial-gradient(circle,var(--color-muted-foreground)_1.5px,transparent_2px)] bg-size-[7px_7px] bg-clip-content bg-origin-content px-[11px] py-3.5 pointer-coarse:block"
      />
    </Parts.Card>
  );
}
