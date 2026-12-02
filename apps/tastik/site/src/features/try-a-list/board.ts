import {
  createChange,
  createTransfer,
  definePrimitive,
  type ChangeDetails,
  type TransferDraft,
  type TransferLists,
  type TransferMessage,
} from "@ui-sdk/core";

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
  state: (options: BoardOptions) => ({
    lists: options.lists ?? options.defaultLists ?? {},
    moving: null as TransferDraft | null,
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
        : { message: (message: TransferMessage) => context.options().message?.(message) ?? "" }),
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
      bind: (el, { api, key }) => api.transfer.bindList(el, key),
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
      bind: (el, { api, key }) => api.transfer.bindItem(el, key),
    }),
  }),
});

export { board, type BoardOptions };
