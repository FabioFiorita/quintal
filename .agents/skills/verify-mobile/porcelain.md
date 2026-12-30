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

- **One stack**: Home, a topic, its proof, or Code samples and one of its files. Back returns to the review, scrolled where it was.
- **Review**: one list of groups. The pill beside the progress opens the claims in the proof, doubts first, and the
  arrows there reach every other one. A mark on a group opens its claim or recording, and what belongs to no single
  group is under About the whole change. Filter holds the scope and the order, and `topic_not_grouped` starts before
  anybody pressed Group changes.
- **Surprises**: `topic_review`. The card above the groups opens each line's code, marked, with the reason above it. One of
  them is a removed line. `topic_repeats` has a card that says nobody sent what was asked for.
- **Moves**: `topic_moves` keeps what to read open, with a folded row for each repeated edit and for the supporting
  files. A moved file says Moved, and opens with where it came from. The circle on a row marks all its files.
- **Comments**: `comments_lines` has an answer, a settled one and one that never arrived. Press a line, and
  another to take the ones between, and the bar at the bottom opens the sheet. The button beside the path is about the whole file. Type, stop the
  app and open it again: the comment is still there, under the review's search. `comments_answers` starts on Home, where
  the badge opens the answer and the row at its top opens the code. To see an answer arrive, reply with the daemon's
  API at `/api/topics/<id>/comments/<id>/reply`. The Android emulator's own keyboard shows the field above it.
- **Approve**: `topic_repeats`. Approve change opens a sheet with what is unread and what goes along. The first try isn't
  delivered, so the bar offers Try again. `topic_approved` opens the agent's answer from the bar, and
  `topic_approved_earlier` asks for a new approval after new commits.
- **Changed again**: `proof_changed_again`. The file opens on Since your review with only what is new, and Whole change is
  beside it. Open the answer, then its file: the first choice says Since your comment.
- **Archive**: `archive`. Swipe a review to archive it, and Undo stays on its row for eight seconds. The box at the top of
  a review does the same, and an archived review says so with Bring back. Mark the last file of the merged one and go
  back: it leaves the list by itself after a few seconds, but never while it's open.
- **Briefing**: the button beside Filter opens it over the topic and says who wrote it and at which commit. Its
  buttons open a claim or cited lines, and the arrow in the banner returns to it. On a phone, the slider starts over.
- **Recordings**: one at full width, in the system's own player. Switching between Before and After while it plays keeps
  the time. The recordings here are WebM, which only Android plays, so for iOS add an MP4 with the `evidence` route.
- **Reset progress**: the last button in Filter, once a file is marked. It asks first, and brings the count back to 0.
- **Marking**: Mark group reviewed and Mark file reviewed on a diff go to the next file that waits. The circle on a
  row marks one file.
- **Code samples**: `samples`. Open the 11 files like the first, press a line in one, and the sheet offers All 12 like it. The
  comment shows under its line and in the list, and the bar at the bottom copies them all. `samples_start` asks the question first,
  and any words but The pages in every app fail there. In a review, `change_samples` has them folded above the changes, and
  `topic_moves` offers Show samples, which fails.
- **Find a file**: `topic_find_file`, then type crossing. The changed file comes first, and the ones under Other files
  open whole in the proof.
- **Proof**: a banner says why it is open. Long lines continue under themselves, and it opens at the cited lines.

## Tablet

- The topic and its proof show together both ways, and choosing a claim, file or commit changes the proof. It starts on
  the briefing, or on the first file.
- The button in the header hides the reviews when sideways, which leaves more room for code. Upright they open over the
  page, and choosing one closes them.
- A phone emulator can show the iPad's sizes. This is an 11-inch iPad upright. Put both back with `reset` when you finish:

  ```sh
  adb shell wm size 1668x2388 && adb shell wm density 320
  ```

## Connecting

- `pairing` forgets the machine. Press Use a link or token, then paste the link that the daemon's `token` command prints. A token alone asks for
  the address. Leave screenshots for after connecting, because the link opens every file on that machine.
- The emulator's camera is black, so check scanning on a phone, with the daemon's `phone` command.
- Stop the test world to see Reconnecting on a topic, and "Your machine isn't answering" after a restart.

## With an account

This runs the test world as a computer linked to a local account server, with its door, in place of `start:testing`:

```sh
node .agents/skills/verify-mobile/porcelain-account.ts # --two adds a second computer
```

It prints the person to sign in with and its process. Open the app without a starting point, because those connect with
the token.

- **Sign in**: the only computer opens by itself, and with two there is a list. Settings switches between them.
- **Stop the app and open it**: the reviews come back without a sign-in.
- **Turn the computer off** with `kill -USR1 <process>`: a restart says "Your machine isn't answering". Signing in then
  waits for it. `kill -USR2 <process>` turns it on and ends every visit, and the app comes back by itself.
- **Recordings** play from the account server, which gets each one from the computer the first time.
