# Porcelain

Porcelain is where a person reviews a change that a coding agent wrote, with the agent's claims and proof beside the
code. Decisions and comments go back to that agent. Questions about the code, and every Git action except Pull, are for
the person's own agent.

- **The [daemon](daemon/src/start.ts) holds everything** on the person's machine, and serves the review app. The
  [server](server/src/app.ts) has only accounts, their computers and tunnels. It never gets a project's name, a path, a
  review or the daemon's token, not even in a log.
- **Read [ACCESS.md](ACCESS.md) before you add a route or touch the door.** The daemon's token opens every file of every
  project, so it never goes in a query string, a log or what `daemon start` prints.
- **The first Porcelain runs beside this one.** Never touch `~/.porcelain` or `refs/porcelain/`. This one is in use too,
  in `~/.porcelain-v2` on port 4920: give each run its own `PORCELAIN_DATA_DIR` and `PORCELAIN_PORT`.
- **Porcelain shows private code, and this repository is public.** Use made-up projects in tests and screenshots.
- **Write to a topic only through `changeTopic`** in the [store](daemon/src/store.ts). Any other write stays invisible
  until somebody reloads. The tables `file_layouts`, `conversations` and `questions` are left from features that are
  gone, and nothing reads them.
- **Apps and daemons update apart.** Add optional fields, and change `protocolVersion` only for a break.
- **Phones and browsers reach the daemon over plain HTTP** on Tailscale, where the clipboard and whatever else needs
  HTTPS has to have a fallback.
- **We draw code and diffs ourselves**, in [web/src/ui](web/src/ui). shadcn's Code Block can't open a comment under a
  line, mark words or split the view, and another viewer would bring its own styles.
- **Only Git's word counts** for what changed, moved or was merged, whatever an agent answers. Git can't show a rebase
  merge, so that review stays complete only while nobody adds commits to its branch.
- **Measure a change to an agent's prompt**, such as the [surprises](daemon/src/features/repository/surprises.ts), on a
  made-up change with planted mistakes and on real merged ones without any. One useless line costs the person's trust.
- **CI can't open the [box](daemon/src/cli/box.ts) that `porcelain break` runs tests in.** After changing it, run tests
  that write files, stop them halfway and look at the files. Only the command line runs tests, never the daemon.
- **Other tools surprise.** `codex queue` succeeds even when no thread woke. `cloudflared` reads the person's own
  settings unless it gets a file. A Claude Code session may hold a message until the person allows it
  (`crossSessionInbound`): Porcelain says so and changes no setting. The keychain can wait for the person, so nothing
  the window needs to open waits for it.
- **The [site](site/astro.config.ts) isn't published.** Its address still shows the first Porcelain, and Fábio approves
  the change.
