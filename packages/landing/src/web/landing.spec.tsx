import { ShoppingCartIcon, LuggageIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { CallToActionClick, PlansCopy } from "../contracts/index.ts";
import {
  Actions,
  ChoiceChips,
  Plans,
  Questions,
  StickyBar,
  followCallsToAction,
  followStickyBar,
} from "./index.ts";

const start = { label: "Start your free week", href: "#start", action: "start" } as const;
const store = { label: "Download on the App Store", href: "#store", action: "app_store" } as const;

const plans: PlansCopy = {
  title: "One subscription",
  yearly: {
    name: "Yearly",
    price: "$14.99 a year",
    perMonth: "$1.25 a month",
    badge: "7 days free",
  },
  monthly: { name: "Monthly", price: "$2.99 a month", note: "No free week" },
  includes: { title: "Both plans include:", features: ["Five kinds of list"] },
  trial: {
    title: "How your free week works",
    steps: [
      { when: "Today", what: "Full access." },
      { when: "Day 5", what: "We email you." },
      { when: "Day 7", what: "The plan starts." },
    ],
  },
  cancel: "Cancel any time",
  where: "Prices in US dollars.",
};

let root: Root;
let host: HTMLElement;

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  root.unmount();
  host.remove();
  scrollTo(0, 0);
});

async function show(element: ReactNode) {
  root.render(element);
  await expect.poll(() => host.childElementCount).toBeGreaterThan(0);
}

test("each call to action reports its place and action, and unknown ones are ignored", async () => {
  const clicks: CallToActionClick[] = [];
  followCallsToAction(["start", "app_store"], (click) => clicks.push(click));
  await show(
    <>
      <Actions place="hero" primary={start} secondary={[store]} note="7 days free" />
      <Plans copy={plans} offer={start} />
      <a href="#mac" data-call-to-action="hero" data-action="mac">
        Mac app
      </a>
    </>,
  );

  await page.getByRole("link", { name: "Download on the App Store" }).click();
  await page.getByRole("link", { name: "Start your free week" }).nth(1).click();
  await page.getByRole("link", { name: "Mac app" }).click();

  expect(clicks).toEqual([
    { place: "hero", action: "app_store" },
    { place: "price", action: "start" },
  ]);
});

test("an app that isn't out yet says so and leads nowhere", async () => {
  await show(
    <>
      <Actions place="hero" primary={start} secondary={[{ label: "iPhone app soon" }]} note="" />
      <Plans copy={plans} offer={{ label: "Coming soon to the App Store" }} />
    </>,
  );

  await expect.element(page.getByText("iPhone app soon")).toBeVisible();
  await expect.element(page.getByText("Coming soon to the App Store")).toBeVisible();
  expect(Array.from(host.querySelectorAll("a"), (link) => link.textContent)).toEqual([start.label]);
});

test("the sticky bar appears once the hero's button scrolls away and hides at the next main button", async () => {
  await show(
    <>
      <Actions place="hero" primary={start} note="7 days free" />
      <div style={{ height: "300vh" }} />
      <Plans copy={plans} offer={start} />
      <div style={{ height: "50vh" }} />
      <StickyBar action={start} note="Cancel any time" />
    </>,
  );
  followStickyBar();
  const bar = host.querySelector<HTMLElement>("[data-sticky-bar]");

  expect(bar?.hasAttribute("data-shown")).toBe(false);
  expect(bar?.inert).toBe(true);

  scrollTo(0, innerHeight * 1.5);
  await expect.poll(() => bar?.hasAttribute("data-shown")).toBe(true);
  expect(bar?.inert).toBe(false);

  document.querySelector("#price a[data-primary]")?.scrollIntoView({ block: "center" });
  await expect.poll(() => bar?.hasAttribute("data-shown")).toBe(false);
  expect(bar?.inert).toBe(true);
});

test("an answer links the phrase it names, inside the sentence", async () => {
  await show(
    <Questions
      title="Questions"
      questions={[
        {
          question: "What about my data?",
          answer: "Delete it any time. The privacy policy says what we keep.",
          link: { text: "privacy policy", href: "/privacy" },
        },
      ]}
    />,
  );

  await page.getByText("What about my data?").click();

  const link = page.getByRole("link", { name: "privacy policy" });
  await expect.element(link).toHaveAttribute("href", "/privacy");
  await expect
    .element(page.getByText(/^Delete it any time\. The privacy policy says what we keep\.$/))
    .toBeVisible();
});

function Chips({ chosen }: { chosen: string[] }) {
  const [value, setValue] = useState<"groceries" | "trip">("groceries");
  return (
    <ChoiceChips
      label="What do you want to organize?"
      value={value}
      choices={[
        { value: "groceries", label: "Groceries", icon: ShoppingCartIcon },
        { value: "trip", label: "A trip", icon: LuggageIcon },
      ]}
      onChoose={(next) => {
        chosen.push(next);
        setValue(next);
      }}
    />
  );
}

test("choosing a chip presses it, and choosing the pressed chip again does nothing", async () => {
  const chosen: string[] = [];
  await show(<Chips chosen={chosen} />);
  const trip = page.getByRole("button", { name: "A trip" });

  await expect
    .element(page.getByRole("button", { name: "Groceries" }))
    .toHaveAttribute("aria-pressed", "true");
  await trip.click();
  await expect.element(trip).toHaveAttribute("aria-pressed", "true");
  await trip.click();

  expect(chosen).toEqual(["trip"]);
});
