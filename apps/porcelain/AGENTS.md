# Porcelain

Porcelain is a review workspace for changes that coding agents write. A topic is one change, and its page is one
screen: the files split into groups, with the claims and evidence of each group as marks on it. The Proof beside them
shows the briefing the builder or a fresh reader wrote, the diff, the cited lines or the recording. The person decides
claim by claim, and the decisions and comments go back to the agent that built the change. Questions about the code or
its history, and every Git action except Pull, are for the person's own agent.

## Who holds what

- **The daemon holds everything.** Repositories, topics, claims, evidence, explainers and decisions live on the
  person's machine, in the [daemon](daemon/src/start.ts)'s SQLite file. Apps talk to the daemon directly.
- **The [server](server/src/app.ts) is thin**: accounts, their linked computers and each one's Cloudflare Tunnel. It never
  gets a project's name, a path, a review or the daemon's token, in its database or its logs. Only its development
  environment exists, at `dev.porcelain.fabiofiorita.com`.
- **A computer joins an account in the browser.** The daemon asks for a [link](server/src/features/links/store.ts), the
  person approves it signed in, and the daemon collects its secret and its tunnel once. Only the emails in the
  Worker's `COMPUTER_OWNERS` secret can approve one, because each tunnel is a name on the owner's own domain.
- **A [visit](server/src/features/visits/store.ts) is one browser on one computer.** It belongs to the sign-in that
  opened it, so signing out, a new password, deleting the account or removing the computer ends it. Removing a computer
  closes it before it asks Cloudflare to delete the tunnel, so a failure there never leaves it open.
- **Reviews stay on the computer.** Nothing copies one anywhere. Checking a claim and grouping changes run the
  person's own Claude Code or Codex, which sends what it reads to its own service, and Settings says so.
- **`porcelain link` opens the computer to its owner's signed-in browsers**, through a
  [tunnel the daemon runs](daemon/src/features/account/account.ts) with `cloudflared`. What comes through it meets the
  [door](daemon/src/features/door/routes.ts), a separate listener that checks every request itself and passes on only
  the routes on its list. [ACCESS.md](ACCESS.md) says how someone could get in and which test covers each way. Read it
  before you add a route or touch the door.
- **Two web apps share the [web package](web/package.json).** The [account pages](web/src/account/router.tsx) sign a
  person in, list the computers and approve a link, and the server's Worker serves them (`build:account`). The review
  app is always the daemon's own. When it comes through the door, the page carries the
  [address that opens this computer](web/src/connection.ts), and a browser without a visit goes there and returns to
  the page it wanted.
- **A video never goes through the tunnel.** The door refuses audio and video, and the app says that it stays on its
  computer.
- **A project appears with its repository's first review.** `topic upsert` finds the project by its Git folder, from any
  worktree, or [makes it](daemon/src/features/projects/projects.ts), named after the repository's folder. Nobody sets one
  up.
- There are no subscriptions and no analytics.
- **The [web app](web/src/app.tsx) is served by the daemon**, so one address on Tailscale is enough, without an account.
  Build it, then start the daemon on the machine's own Tailscale address:

  ```sh
  pnpm --filter @porcelain/web build
  pnpm --filter @porcelain/daemon start --host "$(tailscale ip -4)"
  node apps/porcelain/daemon/src/cli.ts token
  ```

  The last command prints the link that connects a browser. A browser trades the token after `#` for a cookie and drops it from the
  address. That address is plain HTTP, so browser features that need HTTPS, such as the clipboard, need a fallback.

- **The [phone and tablet app](mobile/src/app/_layout.tsx) reads and decides.** It keeps one machine's address and
  token in the device's keychain, and both leave the device only to reach that machine. The daemon's `phone`
  command draws the code to scan. Pull stays on the web.
- **A fresh agent that can only read groups the files**, says which only support the change, and says which group each
  recording shows. A builder that sends its claims has handed the change over, so grouping starts by itself then. On any
  other change the person asks with **Group changes**. The [CLI](daemon/src/cli/commands.ts)'s `groups set` also takes
  groups, and `groups show` prints them. They are kept for one pair of base and head commits, and later commits mark
  them as older. Until then the files are listed by folder.
- **Little stands between the person and the first change.** Above it are two sentences at most, why the change exists
  and what is different now, and the surprises card when there is one. The builder sends them with `--why` and `--now`, and whoever groups the files writes them
  when it didn't. The briefing, beside the search, and the claims, beside the progress, are one press away and never
  listed over the files.
- **A claim is read and answered in the Proof**, with doubts first and arrows to every other claim.
  [attach.ts](client/src/review/attach.ts) finds the group each claim and recording belongs to, and the group shows a
  mark such as "1 doubt" that opens it. One that belongs to several groups or to none is under **About the whole
  change**, after the groups. The claims' bar at the bottom shows only when claims wait for a check or decisions wait to
  be sent.
- **Approve covers the whole change at one commit.** It is a [comment](contracts/src/comments/approval.pure.ts) on the
  whole change with the commit in `approves`, so delivery, answers and news work as they do for every comment.
  [One request](daemon/src/features/agents/approve.ts) sends it with whatever the person hasn't sent yet, once for each
  commit, and the agent finishes the change: Porcelain never merges. A topic's `approved` status is read from it, so it
  shows only after the message arrived and only until the next commit. Web and phone share
  [useApproval](client/src/review/approval.ts).
- **A comment is about one thing**: lines, a whole file, a commit, a point in a picture, words of the brief, a claim or
  the whole change. It
  waits until the person presses Send, and then reaches the [session that made the change](daemon/src/features/agents/deliver.ts)
  with what it is about and the command that answers it. Its replies come back to the comment. Comments never leave the
  machine.
- **Only the person settles a comment.** An agent's `--done` shows as its word, and the group keeps its "1 answer" mark
  until the person marks it done. Send keeps the comment and delivers that one at once, and what
  each thread says about its delivery comes from the [message that carried it](client/src/review/comments.ts).
- **An agent's question is a comment that the agent starts**, with two to four answers to press and the one it
  recommends. The answer goes back the way a comment does. Its mark in the sidebar stays until the person answers or the
  agent runs `questions withdraw`, because seeing a question isn't answering it.
- **A new answer shows in its topic's row** in the sidebar, or on the phone's Home card, whichever review is open, and
  opens at that comment. The daemon keeps [whether the person has seen it](web/src/features/comments/use-seen.ts), so it
  clears on every device once the answer is on a screen somebody is looking at. A comment whose delivery failed shows
  there too, until it arrives or is settled.
- **On the phone a comment opens in its own sheet**, over the thing it is about, and closing it returns there. What the
  person is typing is kept in the [device's keychain](mobile/src/features/comments/drafts.ts) until it's sent, because it
  can quote private code, and forgetting the machine erases it.
- **A comment follows its lines.** The app finds the quoted lines again after every commit. When they changed, the
  comment stays where they were and shows the old lines. shadcn's Code Block shows those. It can't draw the diff: its
  lines sit inside one `pre`, so nothing can open under a line, and it has one column of numbers, no word marks and no
  split view.
- **The session is known from the hand-over.** `topic upsert` reads it from the
  [variables each tool gives its commands](daemon/src/cli/calling-agent.ts), so run it inside the session that made the
  change. An update never replaces it; a flag such as `--claude-session` does. An agent nobody can wake runs
  `comments check` when the person asks it to check Porcelain.
- **The surprises card is empty more often than not.** While the files are grouped, a
  [second fresh agent](daemon/src/features/repository/surprises.ts) reads the diff with the lines the tests lost and
  gained. It names mistakes worth fixing and what the person may not expect: what nobody asked for, what is missing and
  what is gone. Nobody else in Porcelain looks for mistakes. It compares the change with the code beside it, with what
  exists already and with the tests as they were. One useless line costs the person's trust, so it drops what it
  thinks they would shrug at, and the daemon drops a line whose code Git doesn't show as changed. No card means
  nothing was found, and the line under the groups says so, or says that nobody looked. Measure a change to its prompt
  on a made-up change with planted mistakes and on real merged changes that had none, before it ships.
- **New commits are grouped again by themselves**, when the files were grouped before. What the person marked stays
  marked, because a mark belongs to the file's text. The old groups stay on the screen until the new ones are ready.
- **Break it asks whether the tests would notice.** The agent that built the change runs
  [`porcelain break`](daemon/src/cli/break.ts) with its related tests. A fresh agent that can only read
  [picks up to five added lines](daemon/src/features/breaks/breaks.ts), so the builder can't choose easy ones. Each one
  is broken alone, and the group's mark counts the breaks that no test noticed. A break in a file that the tests never
  open isn't counted: the agent is told to pass the tests that open it. The result belongs to one commit, so the next
  commit takes the mark away until somebody runs it again.
- **A broken line never reaches the disk.** The tests run inside [bubblewrap](daemon/src/cli/box.ts), which only Linux
  has. There the whole disk is read-only, what a test writes in the home, the worktree or the temporary folder goes to
  memory, the network is off, and the broken file is laid over the real one. When the command is killed, the kernel
  drops all of it. The CLI runs the tests, never the daemon, so no request can run a command. CI can't open this box, so
  after a change to it, run the command with tests that write files, kill it halfway and look at the files.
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
- **Find a file looks in the whole repository.** The changed files come first, then the ones this change doesn't touch,
  and either opens in the Proof.
- **Pull shows only when it would work**: origin has a commit this branch can move forward to. The
  [daemon](daemon/src/git/pull.ts) asks origin without fetching, when the page opens and when the person comes back to it.
- **The briefing says who wrote it.** `explainer set --by reader` marks one from a fresh reader. An explainer saved
  before that exists has no author, and the app says so.
- **The sidebar lists each topic once**, under its project, with what needs review first.
  [To review](client/src/review/waiting.ts) filters that list to open topics with a doubt, an outdated proof or an
  unchecked claim.
- **The order to read in comes from the agents.** `topic upsert --after <slug>` puts a review right after another one, and
  `--draft` marks one that is still changing until an update leaves the flag out. A draft isn't waiting for anybody, so
  To review and **Open next review** skip it, and its files are grouped once it is ready. The button shows when every
  file is reviewed, and opens the project's next review that is ready and has no reviewed file.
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
  one retires. It has no updater yet. The phone app does the same in a build for the owner's devices, where
  `PORCELAIN_BESIDE_THE_FIRST` sets its name and bundle id. Elsewhere it keeps the id that development builds have.

- **A merged review stays as the person left it.** Git alone says that a change was merged: its base or the project's
  default branch has its commits, or has a squash commit whose title ends in the pull request's number.
  [range.ts](daemon/src/features/topics/range.ts) then fixes the review on its own commits and it stops following the
  branch, until an agent sends the topic again with new commits. A rebase merge can't be recognized, so that review stays
  complete only while nobody adds commits to its branch.
- **The archive only takes a review out of the list.** The [daemon](daemon/src/features/topics/archive.ts) keeps it, so
  every browser agrees, and nothing in the review changes. The person archives any review. A merged one goes by itself
  once it has no doubt to answer, no new answer, no comment or rejection that hasn't arrived and no half-read files.
  New commits and an agent's answer bring one back. A merged review the person brought back stays until they archive it.
- **A review on somebody's screen is never archived by itself.** Each app names the open review when it connects to
  the [live events](daemon/src/features/live/routes.ts), and the rule runs a few seconds after that connection ends, and
  every five minutes. On the phone, everything that follows those events goes through
  [one hook](mobile/src/features/live.ts), because another review's name would open a second connection.
- **What a review shows is held from the start**, because a branch and its folder can go before the daemon sees the
  merge. A ref under `refs/porcelain-v2/` keeps the commits in the repository, where the first Porcelain owns
  `refs/porcelain/`. Pictures, videos and pages are [copied](daemon/src/features/media/keep.ts) to `media` in the data
  folder when they are sent, so a file that is changed later has to be sent again.

## Traps

- The first Porcelain still runs from `~/.porcelain`. Never read or write there. This one keeps its data in
  `~/.porcelain-v2` and answers on port 4920; `PORCELAIN_DATA_DIR` and `PORCELAIN_PORT` change both. Give each
  test run its own.
- `cloudflared` reads `~/.cloudflared/config.yml` unless it is given another file, so the daemon always writes its own.
  Its output can hold the addresses people open, so nothing keeps it.
- A computer's name reaches DNS some seconds after its link. A browser that asks earlier remembers for half an hour that
  the name doesn't exist, so the [list](server/src/features/computers/store.ts) shows it online only after that.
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
- A reviewed file is marked with the fingerprint Git gives its text, so it waits again when the text changes, with a
  line above the groups that names it, and stays reviewed when the same text is committed. The marks and the groups never leave the machine.
- Every change to a topic goes through `changeTopic` in the [store](daemon/src/store.ts), which adds one to its
  version and tells the readers. A write that skips it is invisible until somebody reloads.
- Git alone says which files changed. [related.ts](daemon/src/features/repository/related.ts) drops every path that Git
  doesn't list, keeps each file in one group and shows the rest under Other changes. A big change reaches the agent as
  a [numbered list](daemon/src/features/repository/edits.ts) with a fixed limit, where files with the same edit share
  a number, and the agent answers with numbers.
- A file that comes back opens on **only what changed since the person read it**, in `since` beside the
  [whole diff](daemon/src/git/changes.ts). The mark names the text they read, and a comment names the one it was written
  on, so opening its answer shows the fix even when the file was never marked. Text that wasn't committed is stored in
  Git as a loose object when it is marked. When Git lost it, or a rebase brought another base text for that file, only the
  whole change shows, because the difference would mix in other people's work.
- A line the fix removed is in no version Git compares for the whole change. A comment on it is kept as `earlier`, at the
  place [where it stood](client/src/review/comments.ts).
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
- A database can hold a `file_layouts` table, `history` rows and `conversations` with their `questions`, from features
  that are gone. Nothing reads them, and a topic opens the same with or without them.
- `protocolVersion` changes only for a break. Add optional fields instead, because apps and daemons update apart.
