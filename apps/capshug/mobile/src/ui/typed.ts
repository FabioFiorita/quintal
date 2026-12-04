export const unreadable = Symbol("unreadable");

export type Typed<Value extends string> = Value | null | typeof unreadable;
