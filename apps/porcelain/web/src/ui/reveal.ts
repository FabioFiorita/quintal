function show(element: HTMLElement | null, block: ScrollLogicalPosition) {
  if (!element) return;
  const { scrollX, scrollY } = window;
  element.scrollIntoView({ block });
  if (window.scrollY !== scrollY) window.scrollTo(scrollX, scrollY);
}

export const reveal = (element: HTMLElement | null) => show(element, "nearest");

export const center = (element: HTMLElement | null) => show(element, "center");
