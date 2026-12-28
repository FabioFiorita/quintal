export const reveal = (element: HTMLElement | null) =>
  element?.scrollIntoView({ block: "nearest" });
