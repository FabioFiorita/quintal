import { callToActionPlaces, type CallToActionClick } from "../contracts/index.ts";

export function followCallsToAction<Action extends string>(
  actions: readonly Action[],
  record: (click: CallToActionClick<Action>) => void,
) {
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const link = target?.closest<HTMLElement>("[data-call-to-action]");
    if (!link) return;
    const place = callToActionPlaces.find((known) => known === link.dataset["callToAction"]);
    const action = actions.find((known) => known === link.dataset["action"]);
    if (place && action) record({ place, action });
  });
}

const signsOfAPerson = ["pointermove", "pointerdown", "touchstart", "wheel", "keydown", "click"];

export function whenAPersonIsHere(record: () => void) {
  const here = new AbortController();
  for (const sign of signsOfAPerson)
    window.addEventListener(
      sign,
      () => {
        if (here.signal.aborted) return;
        here.abort();
        record();
      },
      { capture: true, passive: true, signal: here.signal },
    );
}

export function followStickyBar() {
  const bar = document.querySelector<HTMLElement>("[data-sticky-bar]");
  const primaries = Array.from(document.querySelectorAll<HTMLElement>("[data-primary]"));
  const hero = primaries[0];
  if (!bar || !hero) return;
  const visible = new Set<Element>();
  function update() {
    if (!bar || !hero) return;
    const shown = hero.getBoundingClientRect().bottom < 0 && visible.size === 0;
    bar.toggleAttribute("data-shown", shown);
    bar.inert = !shown;
  }
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    update();
  });
  for (const element of primaries) observer.observe(element);
  addEventListener("scroll", update, { passive: true });
}

export function playWhenSeen() {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute("data-shown", "");
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.4 },
  );
  for (const element of document.querySelectorAll("[data-play]")) observer.observe(element);
}
