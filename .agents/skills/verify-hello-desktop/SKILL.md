---
name: verify-hello-desktop
description: Verify the Linux Electron window built from Hello's web renderer against a disposable Worker and D1.
---

# Verify Hello desktop

Run from the repository root after `pnpm install --frozen-lockfile`. Use an
available Linux display or install `xvfb-run` beforehand. The verifier downloads the
pinned Electron binary into the workspace on first use.

```sh
cli=.agents/skills/verify-hello-desktop/cli.ts
v() { node "$cli" "$@" --run review; }
v doctor
v start
v status
v snapshot
v fill textbox Name 'Ada Lovelace'
v click button 'Add greeting'
v wait 'Hello, Ada Lovelace!'
v screenshot .verify/evidence/desktop.png
v stop
```

Start is sandboxed by default. On a host that cannot provide the sandbox, use
`start --no-sandbox` for development. Start, status, and logs label the sandbox
mode. Keep the start or status output in every verification transcript.

Use `start --dialog-fixture` to select a file in the disposable run directory.
The renderer, preload bridge, IPC and file write stay real. Use a normal start
and a person or computer-use agent to verify the native save dialog. Keep
screenshots outside the run directory so they survive stopping it.

For native dialog checks on an isolated Xvfb display, start the session bus
inside that display's environment with `xvfb-run -a dbus-run-session -- bash`.
Run the verifier from that shell and stop it before exiting. This lets the
Linux file chooser open on the same display as Electron.

Follow the [feature map](features/README.md) for release and verification requirements.
