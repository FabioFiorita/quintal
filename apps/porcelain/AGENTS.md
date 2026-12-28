# Porcelain

Porcelain is a review workspace for changes that coding agents write. A topic is one change. Its page has three views:
**Review**, where the person reads and decides, and **Files** and **History**, which are about the repository. Review
is one list: the files split into groups, with the claims and evidence of each group as marks on it. The Proof beside
them shows the briefing the builder or a fresh reader wrote, the diff, the cited lines or the recording. The person
decides claim by claim, and the decisions and comments go back to the agent that built the change.

## Who holds what

- **The daemon holds everything.** Repositories, topics, claims, evidence, explainers and decisions live on the
  person's machine, in the [daemon](daemon/src/start.ts)'s SQLite file. Apps talk to the daemon directly.
- **The [server](server/src/app.ts) is thin**: accounts, where each machine answers, preferences, and copies of
  topics from `synced` projects. It never gets a daemon's token, a file's path on a machine, a video or a picture.
- **Local only is about Porcelain's cloud.** A `local_only` project, the default, is never copied there. The
  [daemon](daemon/src/features/sync/sync.ts) refuses before it opens a connection, and the server's contract
  refuses again. Every new way to send data there goes through that same check, with a test. Going back to
  `local_only` first deletes the server's copies: until the server confirms it, the project stays `synced` and says so.
  Checking a claim, asking history, grouping changes, **Ask Files** and **Organize for me** run the person's own
  Claude Code or Codex in every project, local only included, and the app's words say so.
- There are no subscriptions and no analytics.
- **The [web app](web/src/app.tsx) is served by the daemon**, so one address on Tailscale is enough. Build it, then
  start the daemon on the machine's own Tailscale address:

  ```sh
  pnpm --filter @porcelain/web build
  pnpm --filter @porcelain/daemon start --host "$(tailscale ip -4)"
  node apps/porcelain/daemon/src/cli.ts token
  ```

  The last command prints the link that connects a browser. A browser trades the token after `#` for a cookie and drops it from the
  address. That address is plain HTTP, so browser features that need HTTPS, such as the clipboard, need a fallback.

- **The [phone and tablet app](mobile/src/app/_layout.tsx) reads and decides.** It keeps one machine's address and
  token in the device's keychain, and both leave the device only to reach that machine. The daemon's `phone`
  command draws the code to scan. It has no editor and no Git commands: those stay on the web.
- **A fresh agent that can only read groups the files**, says which only support the change, and says which group each
  recording shows. A builder that sends its claims has handed the change over, so grouping starts by itself then. On any
  other change the person asks with **Group changes**. The [CLI](daemon/src/cli/commands.ts)'s `groups set` also takes
  groups, and `groups show` prints them. They are kept for one pair of base and head commits, and later commits mark
  them as older. Until then the files are listed by folder.
- **Nothing stands between the person and the first change.** A topic opens on its first group. The briefing, beside the
  views, and the claims, beside the progress, are one press away and never listed over the files.
- **A claim is read and answered in the Proof**, with doubts first and arrows to every other claim.
  [attach.ts](client/src/review/attach.ts) finds the group each claim and recording belongs to, and the group shows a
  mark such as "1 doubt" that opens it. One that belongs to several groups or to none is under **About the whole
  change**, after the groups. The bar at the bottom shows only when claims wait for a check or decisions wait to be
  sent.
- **A comment is about one thing**: lines, a point in a picture, words of the brief, a claim or the whole change. It
  waits until the person presses Send, and then reaches the [session that made the change](daemon/src/features/agents/deliver.ts)
  with what it is about and the command that answers it. Its replies come back to the comment. Comments never leave the
  machine, for synced projects too.
- **Only the person settles a comment.** An agent's `--done` shows as its word, and the group keeps its "1 answer" mark
  until the person marks it done. In the web app Send keeps the comment and delivers that one at once, and what
  each thread says about its delivery comes from the [message that carried it](client/src/review/comments.ts).
- **A new answer shows in its topic's row** in the sidebar, whichever review is open, and opens at that comment. The
  daemon keeps [whether the person has seen it](web/src/features/comments/use-seen.ts), so it clears in every browser
  once the answer is on a screen somebody is looking at. A comment whose delivery failed shows there too, until it
  arrives or is settled.
- **A comment follows its lines.** The app finds the quoted lines again after every commit. When they changed, the
  comment stays where they were and shows the old lines. shadcn's Code Block shows those. It can't draw the diff: its
  lines sit inside one `pre`, so nothing can open under a line, and it has one column of numbers, no word marks and no
  split view.
- **The session is known from the hand-over.** `topic upsert` reads it from the
  [variables each tool gives its commands](daemon/src/cli/calling-agent.ts), so run it inside the session that made the
  change. An update never replaces it; a flag such as `--claude-session` does. An agent nobody can wake runs
  `comments check` when the person asks it to check Porcelain.
- **A group is a chapter**: a small change has one to four, a large one three to eight. Its sections name each fix,
  which stays open to read, and each repeated edit, which is one folded row. So two different edits never share a row.
- **Only Git says that a file moved without code changes.** [moves.ts](daemon/src/git/moves.ts) proves it: the same
  bytes, or JavaScript and TypeScript where only import paths changed and each one still leads to the same file. Those
  files get a row of their own, whatever the agent answered. Anything it can't prove counts as a change.
- **The files that only support a change**, such as tests and docs, fold behind one row in their group, sorted by kind,
  and are never counted as code. So does an edit that only follows from another file, such as one that passes a value
  along. Whoever groups the files decides which ones those are, by what the edit does and never by its size, because one
  line can change the product and a workflow is the change itself when the change is about CI.
  [File names](daemon/src/git/supporting.ts) decide for files nobody grouped, and for tests: those always fold, deleted
  ones too, and the row says how many were removed. The daemon answers with flags on each file, so no app
  has a rule of its own.
- **Progress counts groups**, beside the files with code. **Mark group reviewed** marks every file of the group,
  folded ones too. **Reset progress** in Filter, or the CLI's `reviews reset`, takes every mark back and leaves the
  decisions on claims.
- **Files puts what matters first**: pinned folders, then the folders this change touches, with the rest folded under
  All other files. **Organize for me** has an agent suggest pins and hides, and nothing moves until the person accepts.
  The [nearest choice a person made](contracts/src/files/layout.pure.ts) always beats an accepted suggestion. Pins, hides
  and suggestions stay in a [table of their own](daemon/src/store.ts) on the machine, so sync never reads them, for
  synced projects too.
- **Hidden means out of the list, never out of search.** Typing filters names in the app and sends nothing. Only
  [Ask Files](daemon/src/features/files/ask.ts) runs an agent, which can only read. The daemon keeps an answer when Git
  lists the file and the quoted line is really there, and it stores neither the question nor the answer.
- **The briefing says who wrote it.** `explainer set --by reader` marks one from a fresh reader. An explainer saved
  before that exists has no author, and the app says so.
- **The sidebar lists each topic once**, under its project, with what needs review first.
  [To review](client/src/review/waiting.ts) filters that list to open topics with a doubt, an outdated proof or an
  unchecked claim. Where a project is kept shows in the topic's header and in Settings, not in the sidebar.
- **What web and phone share** is in [client](client/src/index.ts), such as the hooks and words, and in
  [contracts](contracts/src/index.ts), such as reading a diff. Each app draws its own parts.
- **Every state has a [starting point](web/testing/starting-points.ts)**, on a real daemon with
  [made-up repositories](web/testing/world.ts). The web tests and the verify-web skill open the same ones, and the
  phone's [own points](mobile/src/starting-points.ts) use the same world.
- **A first visit starts with a [sample review](web/src/features/sample/sample-client.ts)** that needs no machine: the
  topic page with a client that answers from memory, and one false claim to catch. A machine that has projects
  skips it.
- **The [site](site/src/components/home.astro) shows the real app.** Its hero and panes are the sample review from
  [`@porcelain/web/sample`](web/src/features/sample/sample-embeds.tsx), with the site's own explainer, recordings and
  earlier commits added, so a change to a pane also changes the site. Inside the site, a pane must not scroll the page,
  answer keys pressed outside it or call a daemon.
- **The site has no address yet.** `porcelain.fabiofiorita.com` still shows the first Porcelain, so the site's
  `wrangler.jsonc` has no route and there is no deploy script. Fábio approves the change of address.
- **The [desktop app](desktop/src/main.mjs) is the web app in a window**, at `porcelain-v2://app/`. Its main process
  passes the page's `/api` requests to the connected machine and adds the token there, so the page never holds it.
  The system's keychain seals the token on disk.
- **The desktop app can run this computer's own daemon**, which only its Settings show. [Three
  modes](desktop/src/local-daemon.ts): **Off**, where it only views other machines (the default), **While the app is
  open**, a child process, and **Always on**, a [LaunchAgent or a systemd user service](desktop/src/service.ts) that
  starts at login.
- **It's named Porcelain 2**, with its own bundle id and link scheme, so it sits beside the first Porcelain until that
  one retires. It has no updater yet.

- **A merged review stays as the person left it.** Git alone says that a change was merged: its base or the project's
  default branch has its commits, or has a squash commit whose title ends in the pull request's number.
  [range.ts](daemon/src/features/topics/range.ts) then fixes the review on its own commits and it stops following the
  branch, until an agent sends the topic again with new commits. A rebase merge can't be recognized, so that review stays
  complete only while nobody adds commits to its branch.
- **What a review shows is held from the start**, because a branch and its folder can go before the daemon sees the
  merge. A ref under `refs/porcelain-v2/` keeps the commits in the repository, where the first Porcelain owns
  `refs/porcelain/`. Pictures, videos and pages are [copied](daemon/src/features/media/keep.ts) to `media` in the data
  folder when they are sent, so a file that is changed later has to be sent again.

## Traps

- The first Porcelain still runs from `~/.porcelain`. Never read or write there. This one keeps its data in
  `~/.porcelain-v2` and answers on port 4920; `PORCELAIN_DATA_DIR` and `PORCELAIN_PORT` change both. Give each
  test run its own.
- This repository is public, and Porcelain reviews private code. Fixtures, starting points, screenshots and
  recordings use made-up projects, never a real repository's name, path, pull request or text.
- The token opens every file in every project, so it never goes in a query string or a log.
  `daemon start` never prints it, because a service keeps what it prints. A player or a frame
  can't send it, and gets a media ticket that opens one topic's media for a few hours.
- An explainer is a page an agent wrote, so it runs sandboxed and can't call out. The
  [page around it](daemon/src/features/web/web-page.ts) also limits its own `frame-src` to the daemon: without that,
  an explainer could leave for another site with what it knows in the address. It asks to open a claim, a commit or
  lines, and the script the [daemon adds](daemon/src/features/topics/explainer.ts) tells which words are selected, through the few [messages](contracts/src/topics/explainer-messages.ts) the web app understands.
- On the phone, [our own page](mobile/src/ui/explainer-shell.ts) holds that frame. Android lets a page leave when the
  app answers too late, so the frame has to be what stops it.
- A machine with the first Porcelain has its own `porcelain` command, so the app shows the
  [whole command](web/src/features/pairing/link-command.ts) that prints this one's link.
- Git and the agents run through `execFile` in [run.ts](daemon/src/run.ts), never a shell. Paths go through
  [paths.ts](daemon/src/git/paths.ts), which keeps them in the worktree and out of `.git`.
- A topic belongs to one branch, and somebody can switch its worktree away. Then the topic is read from its own
  branch's commits, and whatever changes the worktree or reads it with an agent goes through `editableRoot` or
  `requireOwnBranch` in [workspace.ts](daemon/src/git/workspace.ts), which refuse.
- An approval covers the code the person saw. A commit to a cited file marks it `outdated`, and it is never sent
  until it is given again.
- A reviewed file is marked with the fingerprint Git gives its text, so it waits again when the text changes and
  stays reviewed when the same text is committed. The marks and the groups never leave the machine.
- The [list of nearby repositories](daemon/src/features/projects/nearby.ts) names every repository in the person's
  home folder. A test world points `machine.home` at its own folder, so no real name reaches a screenshot.
- Every change to a topic goes through `changeTopic` in the [store](daemon/src/store.ts), which adds one to its
  version and tells the readers. A write that skips it is invisible until somebody reloads.
- Git alone says which files changed. [related.ts](daemon/src/features/repository/related.ts) drops every path that Git
  doesn't list, keeps each file in one group and shows the rest under Other changes. A big change reaches the agent as
  a [numbered list](daemon/src/features/repository/edits.ts) with a fixed limit, where files with the same edit share
  a number, and the agent answers with numbers.
- An agent's verdict counts only with lines Git confirms. Claims are checked by a new agent that can only read,
  never by the one that built the change.
- Code, trees and diffs are drawn by the parts in [web/src/ui](web/src/ui), on shadcn, and in
  [mobile/src/ui/code](mobile/src/ui/code). Bring no viewer with its own styles or shadow DOM.
- The phone reaches a machine over plain HTTP inside Tailscale, so its [config](mobile/app.config.ts) allows HTTP.
- A development build of the desktop app keeps its daemon in its own profile and takes a free port. A packaged one uses
  `~/.porcelain-v2` and port 4920, so give a packaged test run its own `PORCELAIN_DATA_DIR` and `PORCELAIN_PORT`.
- Waking a session never goes around the tool's own rules. Claude Code tells its agent that the message came from another
  session, and a session that skips permission prompts holds it for the person unless their settings have
  `"crossSessionInbound": "accept"`. Porcelain reports that as `needs_approval` and changes no setting.
- `codex queue` succeeds even when nothing woke the thread, so [deliver.ts](daemon/src/features/agents/deliver.ts)
  starts Codex's own daemon first and reads its warning. On Linux, Orca's command is `orca-ide`: `orca` is a screen reader.
- The keychain may be waiting for the person's answer. Nothing the window needs to open may wait for it.
- `protocolVersion` changes only for a break. Add optional fields instead, because apps and daemons update apart.
