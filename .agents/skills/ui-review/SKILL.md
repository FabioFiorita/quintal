---
name: ui-review
description: Review a product screen as people see it and cut what they don't need, as the final pass before any UI pull request. Renders each screen in both languages, light and dark, at desktop and phone widths, across its states, then checks copy, decoration, hierarchy, space, stability, interaction, contrast, text, consistency, motion and states, fixes only what the findings name, and renders again.
---

# UI review

Agents put too much on the screen and explain what is already visible. A good screen is
used, not read: keep the words a person needs to act, and cut the rest. Run this pass on
every screen a UI pull request changes, after the verify skill for its surface shows it works.

## Calibration

Each product's UI is shadcn/ui on the ui-sdk base from its preset, taken as it comes; the
phone app uses Uniwind pointed at the same tokens. Where a rule below has a default that
differs from the preset or from shadcn's components (cursor, corner radius, focus ring,
spacing scale, colours, hover and selected styles), the preset wins, with the tokens the
product's theme sets (Tastik tightens the corner radii). Say so once in the
report and don't flag it.

- A fix to a shared piece (a component in `src/ui`, a token, a string used on several
  screens) is one change that every screen gets, so check them all.
- Copy lives in the product's `i18n` package. Fix it there, in every language, in the
  plain words people use.
- `pnpm lint` (`ui-rules` and `web-styles`) refuses what a rule can see; this pass covers
  what lint can't judge.
- First-run, paywall and store screens sell the product: they show the product working, or
  the person's own answers, in their top half. A step that is only a title, a line and a
  button is a finding. Cut words there, never the picture.

## Procedure

1. **Render first.** Use the verify skill for the screen's surface with `--app <product>`
   (`verify-web`, `verify-site` and `verify-desktop` drive agent-browser; `verify-mobile`
   drives agent-device). Look at each screen in each language, light and
   dark, at a desktop width and at 390 or 320 px. If you can't render, say so at the top
   and mark which findings need a render to confirm.
2. **Walk the states.** List the states the screen can be in from the catalogue below,
   drive each one (the local client adapters set most of them), and look at it.
3. **Ask three questions per screen.** What do I see first? Is it the most important
   thing? What is the one next action?
4. **Run every rule group** on every state, and tag each finding with its rule ID (U1,
   unslop 13, Stability, States).
5. **Verdict.** Heavy (tells in most groups, or one tell repeated across the screen),
   light (a few), or none. A clean screen is a result: change nothing and say so.
6. **Fix only what the findings name.** Delete first; rewrite only from what the screen
   and code already show, in the language of the string. No layout redesigns, new
   sections or new features. A finding that is a product or design decision (removing a
   section, changing what a paywall or price says, renaming a product term) goes under
   the PR's "Open questions" with your recommendation instead.
7. **Render again** with the same commands and sizes, and re-check what changed: a hole
   where an element was, or a row left with one item, is a leftover to fix.
8. **Report** in the PR: the verdict, a table of rule, found, fixed and kept, every
   rewritten string old → new in each language, what you kept on purpose and why, and
   before and after screenshots attached with `gh pr create --attach`.

## Copy

- **U1 Eyebrows.** Small uppercase or letter-spaced text above a heading, or a chip with a
  dot. Delete; the heading names the section.
- **U2 Decorative numbering.** "01 02 03" on cards. Delete, unless people follow the steps
  in order.
- **U3 Subtitle reflex.** A line under every heading, or a reassurance under a button
  ("Cancel anytime"). Keep it only when it states a fact the screen doesn't already show.
- **U4 Botsplaining.** Text that narrates what the element visibly does ("Use the form
  below to add an item"). Delete. Empty states, errors and destructive confirmations
  stay, edited to one or two plain sentences: what happened, and what to do next.
- **U5 Design notes.** "(updates in real time)", text about how the screen was built.
  Delete.
- **U6 Status strings.** Facts chained with "·", "•" or "|". Give each fact its own place (a second line, a trailing value, a quieter weight or colour), or keep the one people act on. The browser tab title keeps it ("Privacy · Tastik").
- **U7 Labelling everything.** A placeholder, helper text or icon that repeats the
  visible label. Keep the label; keep a placeholder only when it shows a format, and
  helper text only for a constraint nobody could guess ("At least 8 characters").
- **U8 Slogans.** "Built different." One sentence that names the thing and what it does,
  or nothing.
- **Length.** A section heading, card title or short caption in an app screen stays at
  five words or fewer. Hero headings, empty states, errors and form constraints are
  exempt.
- **U21 Arrows.** No arrow after a link or button label; ↗ only for a link that leaves
  the site. A back link's leading ← and an icon-only Next or Previous with an accessible
  name are fine.
- **U22 Generic names.** "Learn more", "Submit", "OK". Name the destination or result.
- **U26 Repeated context.** Never repeat surrounding context or the parent heading or row
  noun in a button label: `Subscribe` beside `$19.99 a year`, `Add` beside `New tag`, `+`
  beside `Files`.

## Writing

Apply to every sentence you keep or write, in each language by its own intent:

- No em dashes, and no spaced hyphens used as dashes (unslop 13). No colon joining two
  clauses (14).
- Plain words (7, 31): not "seamless", "elevate", "unlock", "leverage", "utilize". No
  abstract metaphors (26) or mannered prose (32).
- Say "is" and "has" (8), state the point instead of "not just X, but Y" (9), don't force
  groups of three (10), and don't invent ranges ("from students to teams", 12).
- One name per thing (11): if the product says "list", never "board" or "space" for the
  same thing.
- Sentence case (17), except product terms the product already capitalises.
- Cut filler ("in order to", 23), adverbs (30) and generic conclusions (25). One idea per
  sentence (28), active voice (29). Say what it does, not how it feels (27).
- Labels, buttons and tabs are fragments by design; 28, 29 and 32 apply to sentences.

## Decoration

The test for real state: the element renders from a condition or a value. Markup that
always renders with fixed text is decoration.

- **U9 Badges** ("New", "Beta", "Popular") stay only when bound to real data.
- **U10 Status dots** stay only when bound to a live status; a pulsing skeleton is fine.
- **U11 Icons and emojis** in headings, buttons and feature lists go, unless the icon is
  the control (with an accessible name), carries meaning the text lacks, or sits in a
  toolbar or action menu where every item has one.
- **U24 Edge stripes.** A thick coloured bar on one edge of a card or row goes, unless it
  marks a real state such as an alert.
- **Surface.** Gradients and coloured glows (U17), off-scale spacing (U18), weights above
  600 (U19), and decorative motion such as a reveal on every section or `transition-all`
  (U20) go. Edges in one container line up (U25): fix the container's padding, never one
  item.
- **Charts**, when a screen has one: no title naming the chart type (U12), no reading
  instructions (U13), one encoding per value (U14), hairline scaffolding (U15), direct
  labels over a legend (U16), and note equal stat cards without changing them (U23).

## Craft

- **Hierarchy.** One thing wins the first glance. At most one primary action. When in
  doubt, remove. Shorter text.
- **Space.** No dead or oversized areas, no cramped groups; related things sit closer than
  unrelated ones; repeated rows align in fixed-width slots, even when a slot is empty.
- **Stability.** Nothing changes size when it loads, swaps its label (Copy → Copied),
  is selected or toggled, or swaps content (tabs, a form replaced by a message). Reserve
  the size instead.
- **Interaction feel.** Hover is quieter than selected; press feedback is instant; focus
  rings show from the keyboard only; native controls where the platform has them.
- **Contrast and colour.** Small text stays readable on tinted grounds; the active item
  stands out from its track; one strong colour moment, kept for status and the primary
  action.
- **Text.** No one-word last line in a title or short paragraph; titles fit in three
  lines on a phone; row titles stay on one line with an ellipsis; plain words; errors say
  what to do next.
- **Consistency.** The same piece looks the same on every screen and surface; banners only
  for whole-app problems, a problem with one item shows on that item; toasts use the
  system's piece; actions in rows are real buttons.
- **Motion.** Only where it shows a change; closing faster than opening; respects reduced
  motion (the web check enforces the stylesheet rule; check the phone by hand).

## Phone navigation

- **Push or replace.** Going deeper pushes a screen, so back returns; replace only when
  the previous screen must not come back, such as after signing in.
- **Presentation is meaning.** Push for a step in the same task, a sheet or modal for a
  separate task that ends by returning.
- **Native back.** Keep the platform's back button and swipe back; never a custom one.
- **Tabs are peers.** Each tab keeps its own stack, and no tab opens another tab's screen.
- **No modal on a modal.** A step inside a sheet pushes in the sheet's own stack.
- **One screen per step.** A multi-step flow pushes a screen per step instead of swapping
  content on one screen, so back and swipe back work.

## States

Walk each group and say which states apply. The happy path is one state of many.

- **Data.** First-time empty, filtered to nothing, one item, a few, many (scrolling, a
  fixed header), very long text (a name like "Maria Fernanda de Albuquerque Santos", big
  amounts, a long note), missing optional fields.
- **System.** First load, refresh while visible, couldn't load, offline, partly failed,
  slow, changed elsewhere while viewing, expired (links, sessions).
- **Activity and people.** In progress, just finished (with undo where it exists),
  paused versus failed, signed out, without a subscription.

Rules for every state:

- Every state has a way out: the action that resolves it, and who does it. No dead ends.
- Loading and label swaps keep the element's size.
- A failure is worded as a failure ("Your lists didn't load"), never as a pause or a
  choice.
- One empty-state piece across the product.
- A whole-app problem (offline) can use a banner; a problem with one item shows inline on
  it.

## Sources

Condensed and adapted for Quintal from two MIT-licensed skills. Rule IDs are kept so a
finding can be traced back.

- [unslop-ui](https://github.com/felipebasurto/unslop-ui) by Felipe Basurto: the U rules
  and the writing rules. Its writing rules are adapted from Lauren Tan's unslop in
  [pstack](https://github.com/cursor/plugins/tree/main/pstack), MIT.
- [craft](https://github.com/diego3g/craft) by Diego Fernandes: the critique rules
  (`craft-critique`) and the state catalogue (`craft-states`).

```text
unslop-ui: Copyright (c) 2026 Felipe Basurto
craft: Copyright (c) 2026 Diego Fernandes

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
