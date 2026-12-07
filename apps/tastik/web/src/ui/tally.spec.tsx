import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";

test("the tally appears whole, without drawing, for people who asked for reduced motion", async () => {
  const matchMedia = window.matchMedia.bind(window);
  const reduced = (query: string): MediaQueryList => ({
    matches: true,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
  vi.spyOn(window, "matchMedia").mockImplementation((query) =>
    query.includes("prefers-reduced-motion") ? reduced(query) : matchMedia(query),
  );
  const { TallyDrawing } = await import("./tally.tsx");
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(<TallyDrawing />));
  const lines = [...host.querySelectorAll("line")];
  expect(lines).toHaveLength(5);
  for (const line of lines) expect(line.getAttribute("stroke-dasharray")).toBeNull();
  act(() => root.unmount());
  host.remove();
});
