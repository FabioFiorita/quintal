# Porcelain's desktop app

Run it with `app=porcelain`. `start` runs Porcelain's real server beside the window, with a linked computer and made-up
projects. The pages are inside the app, and reach the server with a session of their own.

```sh
v start
v open /start/review
v inspect
v open "/account?section=computers"
v screenshot "$e/computers.png"
```

`open /start/<name>` opens a starting point signed in, and `features` lists them. To sign in by hand, use
`you@example.com` with the password `a-local-password`. `inspect` also shows the state of this computer's daemon.
`kill -USR1` on the server's process turns the linked computer off, and `-USR2` on.

## This computer's daemon

The account's computers have three modes for this one. In a development run the daemon's folder is inside the run's own profile and it
takes any free port, so it never meets a Porcelain that someone uses here. `~/.porcelain` belongs to the
first Porcelain, and the app refuses it.

- **While the app is open**: after `stop`, nothing answers at the address in the folder's `daemon.url`.
- **Link this computer** needs `cloudflared`, and opens the page that approves the link.
- **Always on** installs a real `systemd --user` service named `com.fabiofiorita.porcelain.daemon`, with a
  suffix for each folder. Choose **Off** before `stop`, or it keeps running. Check with
  `systemctl --user list-units 'com.fabiofiorita.porcelain.*'`.

A packaged build is Porcelain Preview, with `~/.porcelain-v2-preview` and port 4921, like the one the owner uses. Set `PORCELAIN_DATA_DIR` and
`PORCELAIN_PORT` before `start --packaged` when you turn a mode on.

In a deep folder, such as a T3 worktree, `start --packaged` stops with "Socket path too long". Run the AppImage
from a checkout with a shorter path.

## Only a Mac can check

`pnpm --filter @porcelain/desktop package --mac` makes the app and its `.dmg`. Their signature is local and
changes with every build, so the Keychain asks again after an update. Before replacing a test build, delete its
item with `security delete-generic-password -s 'Porcelain Preview Safe Storage'`, but only when nobody uses the app
there.

- The Keychain keeps the key to the session, and asks once.
- **Always on** installs a LaunchAgent in `~/Library/LaunchAgents`, which starts again after a restart and is
  gone after **Off**. Move the app to Applications first.
- `porcelain-preview://topics/<id>` opens the topic, with the app open or closed.
- `https://preview.porcelain.fabiofiorita.com/app/topics/<id>/review` opens it too, but only in a [signed
  build](../release/SKILL.md) in the Applications folder. macOS needs about ten seconds after the first start to learn
  the links. Click one in Slack or Notes: `open` in a terminal and a link clicked inside a browser go to the browser.
- The window's buttons sit in the sidebar's bar, and dragging the bar moves the window.
