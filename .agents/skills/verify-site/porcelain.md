# Verify the Porcelain site

Use `--app porcelain` with the [verify-site skill](SKILL.md). The hero is the web app's own sample review, and each
section below it is a pane of the same review. There are no plans, statistics or error reports, so `features` prints
empty lists, and `integrations` and `throw` have nothing to show.

```sh
v open /
v wait "One of these claims is wrong"        # the review loads after the page
v click button "An order remembers its refund Proven"        # its cited lines open beside it
v click button "Nobody is refunded twice Not checked"
v click button "Check it"        # the check finds a doubt and the lines turn amber
v click button "Reject"
v click link "Evidence"
v open /privacy
v open /pt-BR/support
v console
v errors
```

- A pane loads when it scrolls into view. The page must stay where it was when one loads, and when a tab, claim or
  citation is pressed.
- `J`, `K`, `X` and the other keys work only while the focus is inside a review.
- The explainer runs in a sandboxed frame, so its fonts need the header in `public/_headers`.
