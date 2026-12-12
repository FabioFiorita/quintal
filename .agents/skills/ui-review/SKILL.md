---
name: ui-review
description: Review changed screens and representative uses of shared UI before a UI pull request. Check wording, layout, interaction and states in both languages and themes.
---

# UI review

After verifying the journey, review each changed screen. For a shared component,
token or string, choose representative uses across affected products and surfaces,
including layouts or states likely to break.

1. Render with the surface's verify skill and `--app <product>`. Check English and
   Brazilian Portuguese, light and dark, at desktop and phone widths (390 or 320 px)
   where supported. Lead with any gaps and flag findings that still need a render.
2. Use the [rules and state catalogue](references/rules.md) to identify and drive
   applicable states with local adapters. Apply every rule group to each state.
   What draws the eye first? Does it matter most? Is the next action clear?
3. Respect the product's identity, theme and component preset. Note intentional
   exceptions once. On first-run, paywall and store screens, keep the product in
   action or the person's answers visible in the top half. Flag text-only steps.
4. Tag findings with rule IDs. Delete unnecessary elements first. Edit copy in the
   product's i18n package in both languages using only facts the screen or code
   supports. Keep fixes to the findings. Leave clean screens alone. Skip redesigns,
   new sections and new features.
5. Bring product or design decisions, including section removal, price claims or
   terminology changes, to the owner with a recommendation under “Open questions”.
6. Render again at the same sizes and check for gaps or stranded controls. In the PR,
   give a verdict (heavy for widespread or repeated issues, light for a few, none for
   a clean screen), a table of rules, findings, fixes and intentional choices with
   reasons, and old → new wording in each language. Attach before and after screenshots
   with `gh pr create --attach`.
