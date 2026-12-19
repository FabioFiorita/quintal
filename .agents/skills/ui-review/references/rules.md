# UI review rules and states

Lint already catches eyebrows (U1), facts chained with "·" (U6), fake pulsing status (U10), trailing arrows
(U21), generic labels (U22), edge stripes (U24), dashes, semicolons and the usual AI vocabulary in literal
text. Look for the same problems where lint can't see them, such as a label built from variables, and for the
rest here.

## Copy

- **U2 Decorative numbering.** "01 02 03" on cards goes, unless people follow the steps in order.
- **U3 Subtitle reflex.** A line under every heading, or a reassurance under a button, goes unless it states a
  fact the screen doesn't already show.
- **U4 Botsplaining.** Text that narrates what the element visibly does goes. Empty states, errors and
  destructive confirmations stay, in one or two plain sentences: what happened and what to do next.
- **U5 Design notes.** "(updates in real time)" and other text about how the screen was built goes.
- **U6 Status strings.** Give each fact its own place (a second line, a trailing value, a quieter weight), or
  keep the one people act on. The browser tab title is the exception ("Privacy · Tastik").
- **U7 Labelling everything.** A placeholder stays only when it shows a format, and helper text only for a
  constraint nobody could guess ("At least 8 characters").
- **U8 Slogans.** One sentence that names the thing and what it does, or nothing.
- **U26 Repeated context.** A button doesn't repeat its heading or row: `Subscribe` beside `$19.99 a year`,
  `Add` beside `New tag`, `+` beside `Files`.
- **Length.** A section heading, card title or caption in an app screen has five words or fewer. Hero headings,
  empty states, errors and form constraints are exempt.

For every sentence, in each language by its own intent: plain words, "is" and "has", active voice, one idea,
no filler, no metaphors, no "not just X, but Y", no forced groups of three. Say what it does, not how it feels.
One name per thing: if the product says "list", never "board" or "space" for it. Sentence case, except terms the
product capitalizes.

## Decoration

Markup that always renders with fixed text is decoration; real state renders from a condition or a value.

- **U9, U10 Badges and status dots** stay only when bound to real data.
- **U11 Icons and emojis** in headings, buttons and feature lists go, unless the icon is the control, carries
  meaning the text lacks, or sits in a toolbar or menu where every item has one.
- **U17 to U20** Gradients, coloured glows, off-scale spacing, weights above 600, and motion that shows no
  change go.
- **U25 Edges** in one container line up. Fix the container's padding, never one item.
- **U12 to U16 Charts**: no title naming the chart type, no reading instructions, one encoding per value,
  hairline scaffolding, direct labels over a legend. **U23**: note equal stat cards without changing them.

## Craft

- **Hierarchy.** One thing wins the first glance, with at most one primary action. When in doubt, remove.
- **Space.** No dead areas or cramped groups. Repeated rows align in fixed-width slots, even when one is empty.
- **Stability.** Nothing changes size when it loads, swaps its label (Copy → Copied), is selected or swaps
  content. Reserve the size.
- **Interaction.** Hover is quieter than selected, press feedback is instant, and focus rings show from the
  keyboard only.
- **Colour.** Small text stays readable on tinted grounds. One strong colour moment, kept for status and the
  primary action.
- **Text.** No one-word last line in a title. Titles fit in three lines on a phone.
- **Consistency.** The same piece looks the same on every screen and surface. Actions in rows are real buttons.
- **Motion.** Closing is faster than opening. Check reduced motion by hand on the phone.

## Phone navigation

- Push for a step in the same task. Use a sheet for a separate task that ends by returning. Replace only when the
  previous screen must not come back, such as after signing in.
- Keep the platform's back button and swipe back. A flow pushes one screen per step, so both work.
- Each tab keeps its own stack, and no tab opens another tab's screen.
- No modal on a modal: a step inside a sheet pushes in the sheet's own stack.

## States

Say which apply:

- **Data.** First-time empty, filtered to nothing, one, a few, many, very long text (a name like "Maria Fernanda
  de Albuquerque Santos", big amounts), missing optional fields.
- **System.** First load, refresh while visible, couldn't load, offline, partly failed, slow, changed elsewhere
  while viewing, expired links and sessions.
- **Activity and people.** In progress, just finished (with undo where it exists), paused versus failed, signed
  out, without a subscription.

Every state has a way out that names who does it. A failure is worded as a failure ("Your lists didn't load"),
never as a pause or a choice. The product has one empty-state piece. A banner is for a whole-app problem such as
offline; a problem with one item shows on that item.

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
