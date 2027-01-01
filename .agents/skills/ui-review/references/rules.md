# UI review rules and states

Lint already catches eyebrows (U1), facts chained with "·" (U6), fake pulsing status (U10), trailing arrows
(U21), generic labels (U22), edge stripes (U24), dashes, semicolons and the usual AI vocabulary in literal
text. Look for the same problems where lint can't see them, such as a label built from variables, and for the
rest here.

## Copy

- **U2 Decorative numbering.** "01 02 03" on cards goes, unless people follow the steps in order.
- **U3 Subtitle reflex.** A line under every heading, or a reassurance under a button, goes unless it states a
  fact the screen doesn't already show.
- **U4, U5 Botsplaining.** Text that narrates what the element visibly does, or how the screen was built, goes.
  Empty states, errors and destructive confirmations stay, in one or two plain sentences.
- **U6 Status strings.** Give each fact its own place (a second line, a trailing value, a quieter weight), or
  keep the one people act on. The browser tab title is the exception ("Privacy · Tastik").
- **U7 Labelling everything.** A placeholder stays only when it shows a format, and helper text only for a
  constraint nobody could guess ("At least 8 characters").
- **U26 Repeated context.** A button doesn't repeat its heading or row: `Subscribe` beside `$19.99 a year`,
  `Add` beside `New tag`, `+` beside `Files`.
- **Length.** A section heading, card title or caption in an app screen has five words or fewer. Hero headings,
  empty states, errors and form constraints are exempt.

Write each language by its own intent, in plain words that say what the thing does, not how it feels. One name per
thing: if the product says "list", never "board" or "space" for it. Sentence case, except terms the product
capitalizes.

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

- **One thing wins the first glance**, with at most one primary action. When in doubt, remove.
- **Nothing changes size** when it loads, swaps its label (Copy → Copied), is selected or swaps content. Reserve the
  size, and give repeated rows fixed-width slots, even when one is empty.
- **One strong colour moment**, kept for status and the primary action.
- **Titles** fit in three lines on a phone, with no one-word last line.
- **The same piece looks the same** on every screen and surface.
- **Reduced motion** needs a check by hand on the phone.

## Phone navigation

- Push for a step in the same task. Use a sheet for a separate task that ends by returning, and push its steps in the
  sheet's own stack, never a second sheet.
- No tab opens another tab's screen.

## States

Check the ones that apply, and the ones people forget: filtered to nothing, one item, very long text (a name like
"Maria Fernanda de Albuquerque Santos", big amounts), refresh while visible, partly failed, changed elsewhere while
viewing, expired links and sessions, and without a subscription.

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
