# Verify the Tastik site

Use `--app tastik` with the [verify-site skill](SKILL.md). The home page's hero has a
playable list with five everyday chips, each opening a kind of list; `features` prints each
chip with its kind and example rows, and where each call to action leads. On a phone width
the sticky bar with Start your free week appears once the hero's button scrolls away.

```sh
v open /
v integrations
v click button "A project"
v board
v drag "Pick a web address" doing
v card "Publish"
v press Space
v press ArrowRight
v press Space
v board
v call-to-action hero "Mac app"
v call-to-action price "Start your free week"
v throw probe
v integrations
```

In A trip, a Multi list, Book the cabin has a stage circle where a tick box would be: half
filled on Doing, ticked on Done, and on Done it isn't a button. The circle widens its touch
area, so `click` refuses it; focus it from the field below and press Space:

```sh
v click button "A trip"
v fill textbox "New item" ""
v press Shift+Tab
v press Space
```

`drag` presses the mouse on a card and moves it in steps into a column (`todo`,
`doing` or `done`), the way a person drags. `card` focuses a card for the keyboard
path. `board` prints each column's cards. The run builds with the local integrations:
`integrations` prints what analytics and error reporting recorded in `window.__tastik`:
a `hero_choice_chosen` per chip and a `call_to_action_clicked` per call to action.

## The Mac download page

`/download` (and `/pt-BR/download`) offers the newest published Tastik release that has
the Mac file. The local build reads sample releases instead of GitHub: a published 5.1.0
by default, `?releases=none` for no releases at all, and `?releases=draft` for a draft
only. Both of the last two show that the Mac app isn't out yet.

```sh
v open /download
v wait "Download Tastik 5.1.0"
v open "/pt-BR/download?releases=none"
v wait "O app para Mac ainda não saiu"
```
