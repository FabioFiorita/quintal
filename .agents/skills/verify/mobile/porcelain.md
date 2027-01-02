# Verify Porcelain mobile

The app talks to Porcelain's real server,
which `v start` runs with a linked computer and made-up repositories on this run's own port and folder. `v ask` has
nothing to tell it. A starting point forgets what the phone kept, but what you did to a review stays until `v stop` and
`v start` again.

## Starting points

Each one signs in first as `you@example.com` (password `a-local-password`), so it also works on a fresh install.
The repositories, alerts and code stay in English in both languages, because a person's own agent writes them.

## Phone

- **One stack**: Home, a topic, its proof, or Code and one of its files. Back returns to the review, scrolled where it was.
- **Review**: one list of groups. A mark on a group opens its recording or picture, the arrows there reach the others,
  and what belongs to no single group is under About the whole change. Filter holds the scope and the order.
- **Asking for a review**: `ask` opens Home. Press Without a review, above the reviews, to see two pull requests without
  one. Choose the other chat of the first, and Ask T3 Code opens its new review, which says who is writing it. The draft
  has no chat, so its review has a message to copy, as `topic-not-written` does. The row goes away with its last change.
- **A project's settings**: `settings`, then Projects. There `~/.codex-work` exists and any other folder is refused. The
  choices stay after a restart, and with a folder, a part in the Patterns of the project's Code fails and names it. Remove
  project asks first, and then the project and its reviews are gone from the web app too, until `v start`.
- **A project's first review**: `topic-setup`. Nobody chose the agent for Paper Maps, so its review starts with the
  choices, and Start waits for an account. Press it, and the card gives way to what the agent found. Another project's
  choices, except the account, are where these begin.
- **Surprises**: `topic-review`. The card above the groups opens each line's code, marked, with the reason above it. One
  is a removed line, and one is a claim of the builder that the code doesn't keep. Fix it, Leave it and Reply answer
  each one. A file's row says 1 alert, and its diff has the alert under its line, which opens the sheet with the reason.
  An agent's question can stand on a line too, as in Give each screen its own folder. `topic-repeats` has a card that says nobody sent what was asked for.
- **Quick steps**: `topic-moves` starts with a step that only moves files. Its parts are folded rows, Git's own counts are
  under its title, and the one file whose code changed is open above them. A moved file says Moved, and opens with where
  it came from. The circle on a row marks all its files.
- **Comments**: `comments-lines` has an answer, a settled one and one that never arrived. Press a line, and
  another to take the ones between, and the bar at the bottom opens the sheet. The button beside the path is about the whole file. Comment beside
  Mark group reviewed is about that group, and its answer shows under the group's files. Type, stop the
  app and open it again: the comment is still there, under the review's search. `comments-answers` starts on Home, where
  the badge opens the answer and the row at its top opens the code. To see an answer arrive, reply with the
  linked computer's `porcelain` command, with `PORCELAIN_DATA_DIR` as its folder in the run. The Android emulator's own keyboard shows the field above it.
- **Approve**: `topic-repeats`. Approve change opens a sheet with what is unread and what goes along. The first try isn't
  delivered, so the bar offers Try again. `topic-approved` opens the agent's answer from the bar, and
  `topic-approved-earlier` asks for a new approval after new commits.
- **Changed again**: `proof-changed-again`. The file opens on Since your review with only what is new, and Whole change is
  beside it. Open the answer, then its file: the first choice says Since your comment.
- **Archive**: `archive`. Swipe a review to archive it, and Undo stays on its row for eight seconds. The box at the top of
  a review does the same, and an archived review says so with Bring back. The merged one stays a week after
  its last change. With At once in Settings and its last file marked, it leaves by itself within five minutes.
- **Briefing**: the button beside Filter opens it over the topic and says who wrote it and at which commit. Its
  buttons open lines of the code, and the arrow in the banner returns to it. On a phone, the slider starts over.
- **Recordings**: one at full width, in the system's own player. Switching between Before and After while it plays keeps
  the time. The recordings here are WebM, which only Android plays, so for iOS add an MP4 with the `evidence` route.
- **Reset progress**: the last button in Filter, once a file is marked. It asks first, and brings the count back to 0.
- **Marking**: Mark group reviewed and Mark file reviewed on a diff go to the next file that waits. The circle on a
  row marks one file.
- **Code**: `files`. The apps in open reviews come first, without settings or tests. All files opens the rest: folders open in place, and the one in infra goes nine deep to a very long name. `.env` is on the
  computer and isn't listed or found. Back from a file returns to the list where it was.
- **Patterns**: `patterns`. Open Forms: two ways of the same job stand one above the other, and the second one's name and
  each file count open a menu. Copy prompt copies a question about them, and Start thread opens a sheet with the same
  words to change first. Nothing starts in the real T3 Code. `patterns-start` asks which part to compare, lists the
  places, and any words but The forms and pages in every app fail there. The harbor gates never finishes.
- **Find a file**: `topic-find-file`, then type crossing. The changed file comes first, and the ones under Other files
  open whole in the proof.
- **Proof**: a banner says why it is open. Long lines continue under themselves, and it opens at the cited lines.

## Tablet

- The topic and its proof show together both ways, and choosing a picture, file or commit changes the proof. It starts on
  the briefing, or on the first file.
- The button in the header hides the reviews when sideways, which leaves more room for code. Upright they open over the
  page, and choosing one closes them.
- A phone emulator can show the iPad's sizes. This is an 11-inch iPad upright. Put both back with `reset` when you finish:

  ```sh
  adb shell wm size 1668x2388 && adb shell wm density 320
  ```

## Account

- `first-run` starts the first run. In Try it, Continue asks for the step that's wrong until you send it back.
  Stop the app on a later step and open it: the same step comes back. It ends at Check your email, and nothing else
  opens until the email is confirmed.
- I already have an account opens the sign-in. After it, stop the app and open it: the reviews come back without one.
- `computer-off`: the review says that the computer isn't answering, with Try again. Any other starting point turns the
  computer on again. A review that was open before stays to read, with a note, and nothing on it approves, checks, sends
  or finds a file. A comment you send then is kept as Unfinished comment.
- `settings` opens the same sheet as Tastik and Capshug: the account first, then the computers, projects, merged reviews
  and how reviews work, Preferences with the appearance and usage numbers, Help and Sign out. Each row opens its
  page inside the sheet. Removing a computer asks first.
- **Usage numbers**: in `settings`, turn Share usage numbers off. From then on, `v integrations` shows no new event and no
  error, also after a restart.
- **Notifications**: `notification`, then leave the app within five seconds. Press the notification: the review opens,
  also when the app was stopped. Asking for a review, or sending comments, asks for permission once. In Settings,
  Notifications says On or Off, and offers the device's settings once they were refused. `v ask` can't show what the server
  sent: use the server's `sent` for that. Only an iPhone with Porcelain Preview, or a build with the Firebase file, gets a real one.
- Swipe an archived review to delete it. It asks first, and the review is gone from the web app too.
- Pause the server with `kill -STOP` on the process `v status` shows, to see Reconnecting on a topic, and "Porcelain
  isn't answering" after a restart.
