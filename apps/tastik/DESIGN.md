# Tastik design

## Idea

**Lists that tick, count, add up and move along.** In Portuguese: **Listas que marcam, contam, somam e avançam.**

Tastik is for people who keep the same lists again and again: the one who does the shopping, the one who packs for the family, the one who tracks what a trip or a renovation costs. They reach for it when a list in Notes stops working, because they need to count, total, or move things between stages.

The first view says that promise and proves it: under the headline, a real list adds up to a total. Five chips above it turn the same card into each kind of list (simple, stepper, calculator, kanban and multi), so the promise doesn't read as "only a calculator".

**Personality:** exact, warm, unhurried. Tastik keeps lists; it doesn't remind, nag or warn.

## Never says

- "Organize your life", "never forget", "get more done", "productivity", "powerful", "all-in-one".
- "Budget", "finance" or "expenses". Tastik adds up a list; it isn't a money app.
- "AI-powered". The assistant is shown doing something, not named as a feature.
- Streaks, overdue, countdown offers, "50% off", or anything in red.
- Free versus Pro. Everything is in the subscription.
- "Coming soon", "the new Tastik", "before launch". Nobody sees the site before the app is out, so it always speaks as if it is.

## Identity

Paper and graphite, with ochre for the total. Paper reads as a kept list and no list app uses a warm neutral; ochre isn't red, so nothing looks like a warning.

| Token      | Light     | Dark      | Use                                                                   |
| ---------- | --------- | --------- | --------------------------------------------------------------------- |
| Paper      | `#f4efe6` | `#1b1a17` | The page                                                              |
| Card       | `#fffdf8` | `#262420` | Lists, plans, inputs                                                  |
| Graphite   | `#24221e` | `#efeae0` | Text, and the button and ticked boxes in light mode                   |
| Quiet text | `#5f594e` | `#a9a295` | Secondary text                                                        |
| Line       | `#e2dacb` | `#3a372f` | Row dividers, chip and input borders                                  |
| Ochre      | `#b7791f` | `#e3a948` | The total. In dark mode also the button, the selected chip and ticks. |

Contrast: text 13.9:1 light and 14.5:1 dark, quiet text 6.1 and 6.9:1. Ochre on a card is 3.6:1 in light mode, so it is only for bold numbers at 22 px and up and for fills, never for body text.

- **Type:** Schibsted Grotesk for everything, self-hosted and bundled in the app (Open Font License). 700 for headings with tight tracking, 400–600 for the rest. Tabular figures for counts. Amounts and totals use the default figures, because the tabular full stop is as wide as a digit and splits decimals apart.
- **Shape:** 18 px cards, 12 px controls and inputs, round chips. Rows sit on a card, separated by a line.
- **Motion:** settled, never bouncy. The hero rises in line by line on load. Switching kinds brings the rows in one after another, a tick pops and its strike-through draws across, and totals and counts settle when they change. Controls press in slightly. Numbers roll: up when they grow, down when they shrink, and only the digits move. The assistant card plays once when it comes into view: the request, each step ticking in, then the list and its attachment. Other sections rise in as they scroll into view where the browser supports scroll-driven animation, and simply appear elsewhere. Reduced motion turns all of it off.

### Icon

A tally of five: four upright strokes crossed by one diagonal stroke. Counting is the thing no other list app's icon shows, five matches the five kinds of list, and it avoids the tick that 7 of 8 to-do apps use. The crossing stroke is ochre, the same colour as the total.

On a 1024 grid: strokes 60 wide with round caps at x = 347, 457, 567 and 677, from y = 300 to 724. The crossing stroke is 68 wide, from (252, 672) to (772, 352).

| Version | Background | Strokes   | Crossing stroke |
| ------- | ---------- | --------- | --------------- |
| Light   | `#f4efe6`  | `#24221e` | `#b7791f`       |
| Dark    | `#1b1a17`  | `#efeae0` | `#e3a948`       |
| Tinted  | `#000000`  | `#8a8a8a` | `#ffffff`       |

The app ships all three, and iOS picks one from the home-screen setting. Android's themed icon uses the tinted shape.

## Rules

- Rows mirror the app: a checkbox on simple, stepper and calculator rows; steppers with − and + on stepper rows; calculator rows show their amount with a true minus sign (−, not a hyphen) when negative, in the same colour as other numbers. Numbers have no currency. Kanban has three fixed columns (To Do, Doing, Done). In multi, each row is simple, stepper, calculator or kanban.
- Plain words on every page people read. Technical detail for assistants lives in the files written for them.
- Prices lead with the yearly plan and the free first week; the weekly plan comes second, for a single trip or project. Each language shows one fixed price: $19.99 a year and $0.99 a week in English, R$ 129,90 and R$ 6,90 in Portuguese. The page says the App Store shows the price where you live.
- People who bought Tastik Pro before find that the subscription is free for them in the terms and on the support page, not on the home page.
- Steppers show the count between − and +; it isn't a field to type in.
- Don't split features into free and paid. Everything is in the subscription.

## Decisions

| Date       | Decision                                                                                                                       | Why                                                                                                                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-01 | A new identity, not a re-skin of the old site or `@tastik/ui`.                                                                 | The old look didn't say what makes Tastik different.                                                                                              |
| 2026-12-02 | "Tally": lists that count and add up, in paper, graphite and ochre, with a tally-of-five icon.                                 | Of 20 list, to-do and companion apps checked, none promises counting and totals, uses a warm neutral, or has an icon that isn't a tick.           |
| 2026-12-02 | The promise leads; five chips under it show every kind of list.                                                                | "Count and add up" alone read as a single kind of list.                                                                                           |
| 2026-12-02 | Calculator rows show a signed amount, with no stepper.                                                                         | That's how the app treats them: amounts can be negative, and they're typed, not stepped.                                                          |
| 2026-12-02 | Lead with the yearly price; the weekly price comes second.                                                                     | None of the 20 apps leads with a weekly price, and $1 a week is 2.7 times the yearly plan, so leading with it reads as the expensive kind of app. |
| 2026-12-01 | Every kind of list gets its own example, Multi included; kanban drags between the app's three fixed columns.                   | People should try the real behaviour, not a simplified one.                                                                                       |
| 2026-12-02 | Kanban drag uses UI SDK's move-between-lists behaviour, with keyboard moves and screen-reader announcements in both languages. | One tested behaviour for mouse, touch and keyboard instead of a hand-rolled drag.                                                                 |
| 2026-12-02 | On touch screens, kanban cards drag by a grip of dots; the rest of the card scrolls.                                           | UI SDK has no press-and-hold, and a whole-card drag would take over scrolling on a phone.                                                         |
| 2026-12-02 | The site is styled with Tailwind classes on `src/ui` components, and only `src/ui` imports UI SDK.                             | Quintal's web UI is Tailwind v4 checked by `@shadcn/lint`; the first version's hand-written CSS would have been copied.                           |
| 2026-12-02 | Multi rows can be kanban too.                                                                                                  | That's how the app works; the first version of this brief said otherwise.                                                                         |
| 2026-12-02 | No waitlist and no coming-soon wording.                                                                                        | The owner: "Waitlist: I don't think we need that. We can skip that." Then: "We wouldn't show the landing page to anyone until the app is done."   |
| 2026-12-02 | The promise names four verbs: tick, count, add up, move along.                                                                 | "Count and add up" read as only the calculator and stepper kinds.                                                                                 |
| 2026-12-02 | Fixed prices per language: USD in English, BRL in Portuguese.                                                                  | Visitors see a real price in their own currency instead of a sample.                                                                              |
