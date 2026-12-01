---
name: verify-hello-mobile
description: Verify Hello on an owned Android emulator with the project Worker, Metro, and a bound agent-device command.
---

# Verify Hello mobile

Use Android on Linux. The CLI requires the Android SDK, a local emulator system
image, Java, agent-device, and an unused emulator profile. Set `HELLO_MOBILE_AVD`
to that profile. The launcher refuses a native build above a one-minute load
of 10. Before booting the emulator, it checks every 30 seconds for up to five
minutes for the one-minute load to reach 12 or below.

```sh
cli=.agents/skills/verify-hello-mobile/cli.ts
v() { node "$cli" "$@" --run review; }
v doctor
v start
v status
```

Use the `emulator` serial from `v status` to open the newly booted device in the
Device panel. Another profile can already be running on a different serial.
Store the owned device's full bound agent-device invocation as a private JSON
array of argv strings and pass its path to `v bind`. Then use
`v open`, `v snapshot`, `v type Name Ada`,
`v tap 'Add greeting'`, and `v screenshot .verify/evidence/hello-android.png`.
If Expo opens its development menu on first launch, use `v tap Close`.
Use `v analytics` to read events from the running app.
Use `v close` to release the driver session and `v stop` to stop the run.
Keep screenshots outside the run directory.

Use `v start --client local` to work without the Worker. The development fixture
links also work in a real run. Follow the
[feature map](features/README.md) for each state and the real Worker journey.
