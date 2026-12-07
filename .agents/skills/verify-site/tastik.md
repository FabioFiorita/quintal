# Verify the Tastik site

Use `--app tastik` with the [verify-site skill](SKILL.md). The home page has a playable
list for every kind of list; `features` prints each kind with its example rows.

```sh
v open /
v integrations
v choose Kanban
v board
v drag "Order the sink" done
v card "Paint the ceiling"
v press Space
v press ArrowRight
v press Space
v board
v throw probe
v integrations
```

`drag` presses the mouse on a card and moves it in steps into a column (`todo`,
`doing` or `done`), the way a person drags. `card` focuses a card for the keyboard
path. `board` prints each column's cards. The run builds with the local integrations:
`integrations` prints what analytics and error reporting recorded in `window.__tastik`.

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
