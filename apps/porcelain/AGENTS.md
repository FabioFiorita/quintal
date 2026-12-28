# Porcelain

Porcelain is a review workspace for changes that coding agents write. A topic is one change. Its page has two
layers: the Page says what changed and why, in an explainer or walkthrough the builder made, and the Proof backs
it, with claims checked against the code, evidence, the diff and the commits. The person decides claim by claim,
and the decisions go back to the agent that built the change.

## Who holds what

- **The daemon holds everything.** Repositories, topics, claims, evidence, explainers and decisions live on the
  person's machine, in the [daemon](daemon/src/start.ts)'s SQLite file. Apps talk to the daemon directly.
- **The [server](server/src/app.ts) is thin**: accounts, where each machine answers, preferences, and copies of
  topics from `synced` projects. It never gets a daemon's token, a file's path on a machine, a video or a picture.
- **Local only means local only.** A `local_only` project, the default, never leaves its machine. The
  [daemon](daemon/src/features/sync/sync.ts) refuses before it opens a connection, and the server's contract
  refuses again. Every new way to send data out goes through that same check, with a test. Going back to
  `local_only` also deletes the server's copies.
- There are no subscriptions and no analytics.

## Traps

- The first Porcelain still runs from `~/.porcelain`. Never read or write there. This one keeps its data in
  `~/.porcelain-v2` and answers on port 4920; `PORCELAIN_DATA_DIR` and `PORCELAIN_PORT` change both. Give each
  test run its own.
- This repository is public, and Porcelain reviews private code. Fixtures, starting points, screenshots and
  recordings use made-up projects, never a real repository's name, path, pull request or text.
- The token opens every file in every project, so it never goes in a query string or a log. A player or a frame
  can't send it, and gets a media ticket that opens one topic's media for a few hours.
- An explainer is a page an agent wrote, so it runs sandboxed and can't call out. The web app must also limit its
  own `frame-src` to the daemon: without that, an explainer could leave for another site with what it knows in the
  address.
- Git and the agents run through `execFile` in [run.ts](daemon/src/run.ts), never a shell. Paths go through
  [paths.ts](daemon/src/git/paths.ts), which keeps them in the worktree and out of `.git`.
- Every change to a topic goes through `changeTopic` in the [store](daemon/src/store.ts), which adds one to its
  version and tells the readers. A write that skips it is invisible until somebody reloads.
- An agent's verdict counts only with lines Git confirms. Claims are checked by a new agent that can only read,
  never by the one that built the change.
- `protocolVersion` changes only for a break. Add optional fields instead, because apps and daemons update apart.
