# Tastik design

## Idea

Every app on a phone has a job. Calendar keeps when, Reminders keeps what's due, Notes keeps what you write. Tastik's job is the lists you keep: counts, totals and stages, with no dates. The site shows that by drawing a home screen where each app lights up with its job, and Tastik's widget holds a live list.

The voice is a calm companion. Tastik helps; it never nags, and nothing in it turns red.

## Identity

| Token      | Light                 | Dark      | Use                                               |
| ---------- | --------------------- | --------- | ------------------------------------------------- |
| Field      | `#0f5f43`             | `#0c3f2c` | The garden green behind the hero, primary buttons |
| Ground     | `#f3f8f4`             | `#07140e` | The page                                          |
| Card       | `#ffffff`             | `#0f2a1f` | Lists, plans                                      |
| Text       | `#08261a`             | `#ecf7f0` | Body text                                         |
| Quiet text | `#46604f`             | `#a3bdb0` | Secondary text                                    |
| Accent     | `#ffc53d`             | `#ffc53d` | The action: start the free week. One per view.    |
| Wallpaper  | `#3fae7f` → `#145f44` |           | The drawn phone's wallpaper                       |

The tokens live in the Tailwind theme in `site/src/styles/site.css`: `bg-field`, `text-text-quiet`, `bg-accent` and so on, with light and dark values. The drawn phone and its tiles use the `phone-*` and `draw-*` colours there.

- **Type:** Instrument Sans for everything, self-hosted. Weight carries the hierarchy: 700 for headings with tight tracking, 400–600 for the rest.
- **Shape:** 18 px cards, 12 px controls, 14 px rows. Rows sit on an inset tint, not on borders.
- **Motion:** new rows arrive with a 300 ms rise; the drawn phone eases tiles in and out. Reduced motion turns both off.

## Rules

- Draw other apps as generic tiles, never their vendor icons.
- Plain words on every page people read. Technical detail for assistants lives in the files written for them.
- Rows mirror the app: a checkbox on simple, stepper and calculator rows, numbers without currency, kanban in three fixed columns (To Do, Doing, Done).
- Prices on the page are samples until they come from the App Store, and the page says so.
- Don't split features into free and paid. Everything is in the subscription.

## Decisions

| Date       | Decision                                                                                                                       | Why                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| 2026-12-01 | A new identity, not a re-skin of the old site or `@tastik/ui`.                                                                 | The old look didn't say where Tastik fits among the apps people already have.                                           |
| 2026-12-01 | The home-screen direction won over “move your scraps to Tastik” and “sort things into the right app”.                          | It shows Tastik's place at a glance and keeps a live list in the first view.                                            |
| 2026-12-02 | Green field with a marigold action, instead of cobalt.                                                                         | Calm, means done, and keeps the current icon. Marigold stays for the one action.                                        |
| 2026-12-01 | Every kind of list gets its own example, Multi included; kanban drags between the app's three fixed columns.                   | People should try the real behaviour, not a simplified one.                                                             |
| 2026-12-02 | Kanban drag uses UI SDK's move-between-lists behaviour, with keyboard moves and screen-reader announcements in both languages. | One tested behaviour for mouse, touch and keyboard instead of a hand-rolled drag.                                       |
| 2026-12-02 | On touch screens, kanban cards drag by a grip of dots; the rest of the card scrolls.                                           | UI SDK has no press-and-hold, and a whole-card drag would take over scrolling on a phone.                               |
| 2026-12-02 | The site is styled with Tailwind classes on `src/ui` components, and only `src/ui` imports UI SDK.                             | Quintal's web UI is Tailwind v4 checked by `@shadcn/lint`; the first version's hand-written CSS would have been copied. |
