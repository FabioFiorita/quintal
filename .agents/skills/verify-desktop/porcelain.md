# Porcelain's desktop app

Run it with `app=porcelain`. The window opens `porcelain-v2://app/`, and the main process forwards its
requests to the machine it's connected to, so the page never holds that machine's token.

## Connected to a made-up machine

`start --server` runs the web app's test world beside the window. `connect <topic>` pairs the two and opens
one of its topics:

```sh
v start --server
v connect seat
v inspect
v open /settings
v screenshot "$e/settings.png"
```

`inspect` also shows the connection and the state of this computer's daemon.

## Signed in to an account

`start --server` also runs an account server, with the made-up machine linked to it through a stand-in for
Cloudflare. Press Sign in and use `ana@example.com` with the password `correct horse battery`. The window then
leaves `porcelain-v2://app` for the account's page and the computer's own address, where `open` can't lead and
`inspect` shows no connection. `kill -USR1` on the server's process turns the computer off, and `-USR2` on.

## This computer's daemon

Settings has three modes. In a development run the daemon's folder is inside the run's own profile and it
takes any free port, so it never meets a Porcelain that someone uses here. `~/.porcelain` belongs to the
first Porcelain, and the app refuses it.

- **While the app is open**: after `stop`, nothing answers at the address `inspect` showed.
- **Always on** installs a real `systemd --user` service named `com.fabiofiorita.porcelain.v2.daemon`, with a
  suffix for each folder. Choose **Off** before `stop`, or it keeps running. Check with
  `systemctl --user list-units 'com.fabiofiorita.porcelain.v2.*'`.

A packaged build uses `~/.porcelain-v2` and port 4920, like the one people run. Set `PORCELAIN_DATA_DIR` and
`PORCELAIN_PORT` before `start --packaged` when you turn a mode on.

In a deep folder, such as a T3 worktree, `start --packaged` stops with "Socket path too long". Run the AppImage
from a checkout with a shorter path.

## Only a Mac can check

`pnpm --filter @porcelain/desktop package --mac` makes the app and its `.dmg`. Their signature is local and
changes with every build, so the Keychain asks again after an update. Before replacing a test build, delete its
item with `security delete-generic-password -s 'Porcelain 2 Safe Storage'`, but only when nobody uses the app
there.

- The Keychain keeps the machine's token and the key to the sign-in cookies, and asks once.
- **Always on** installs a LaunchAgent in `~/Library/LaunchAgents`, which starts again after a restart and is
  gone after **Off**. Move the app to Applications first.
- `porcelain-v2://topics/<id>` opens the topic, with the app open or closed.
- The window's buttons sit in the sidebar's bar, and dragging the bar moves the window.
