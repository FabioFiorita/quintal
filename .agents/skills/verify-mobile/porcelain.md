# Verify Porcelain mobile

Use `--app porcelain` with the [verify-mobile skill](SKILL.md). The app talks to a real daemon, so keep the
test world running beside Metro. It uses made-up repositories and its own folder:

```sh
pnpm --filter @porcelain/web start:testing # answers on port 4940, which v start forwards
```

Restarting it brings its data back. The app has no analytics, so `v integrations` prints nothing.

## Starting points

Each one connects to the test world first, so it also works on a device that was never paired. Add a
language or a theme to the link:

```sh
v open "start/topic_review?language=pt-BR&theme=dark"
```

The repositories, claims and code stay in English in both languages, because a person's own agent writes them.

## Phone

- **One stack**: Home, a topic, its proof. Back returns to the same view, scrolled where it was.
- **Review**: opens on Changes. The button beside the search names the open list and its count, and opens a sheet with
  Claims, Evidence and the briefing. A list keeps its place when you come back. A mark on a change opens that claim or
  recording in the proof, and the arrow in Evidence goes to its change. Filter holds the scope, the order and the
  supporting files, and `topic_not_grouped` starts before anybody pressed Group changes, with no other list to open.
- **Briefing**: opens over the topic and says who wrote it and at which commit. Its buttons open a claim or cited lines,
  and the arrow in the banner returns to it. On a phone, the slider starts over.
- **Recordings**: one at full width. Switching between Before and After while it plays keeps the time.
- **Reset progress**: the last button in Filter, once a file is marked. It asks first, and brings the count back to 0.
- **Marking**: Mark group reviewed and Mark file reviewed on a diff go to the next file that waits. The circle on a
  row marks one file.
- **Files**: `topic_monorepo` shows pinned folders, the ones this change touched and the rest folded. ⋯ on a row pins
  or hides it, and the button beside the search suggests both. Typing filters names, and Ask Files, under the field so
  the keyboard never covers it, answers with places that open at their lines.
- **Proof**: a banner says why it is open. Long lines scroll sideways, and it opens at the cited lines.

## Tablet

- Sideways, topics, the topic and its proof show together, and choosing a claim, file or commit changes the proof.
- Upright, topics stay beside the topic, and the proof opens over the topic.

## Connecting

- `pairing` forgets the machine. Paste the link that the daemon's `token` command prints. A token alone asks for
  the address. Leave screenshots for after connecting, because the link opens every file on that machine.
- The emulator's camera is black, so check scanning on a phone, with the daemon's `phone` command.
- Stop the test world to see Reconnecting on a topic, and "Your machine isn't answering" after a restart.
