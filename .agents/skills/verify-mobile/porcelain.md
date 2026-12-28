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
v open "start/topic_claims?language=pt-BR&theme=dark"
```

The repositories, claims and code stay in English in both languages, because a person's own agent writes them.

## Phone

- **One stack**: Home, a topic, its proof. Back returns to the same view, scrolled where it was.
- **Explainer**: the page keeps its slider's value after another view. Its buttons open a claim or cited lines.
- **Claims**: one is open at a time. A decision opens the next one without a decision and scrolls to its buttons.
  From the proof, a decision goes back to Claims.
- **Evidence**: one recording at full width. Switching between Before and After while it plays keeps the time.
- **Changes**: Mark reviewed on a file's diff goes to the next one. By change folds files with a similar edit, the
  circle on a group marks all of them, and `topic_not_grouped` starts before anybody pressed Group changes.
  Supporting files, such as tests, are hidden with their count, and `topic_by_change_supporting` shows them.
- **Proof**: a banner says why it is open. Long lines scroll sideways, and it opens at the cited lines.

## Tablet

- Sideways, topics, the topic and its proof show together, and choosing a claim, file or commit changes the proof.
- Upright, topics stay beside the topic, and the proof opens over the topic.

## Connecting

- `pairing` forgets the machine. Paste the link that the daemon's `token` command prints. A token alone asks for
  the address. Leave screenshots for after connecting, because the link opens every file on that machine.
- The emulator's camera is black, so check scanning on a phone, with the daemon's `phone` command.
- Stop the test world to see Reconnecting on a topic, and "Your machine isn't answering" after a restart.
