# Remote Android

Use the environment's device tools. A managed launcher may already do the steps below; use it once per
app and follow the same feature map and evidence rules as a local run.

For an x86_64 emulator, download the development client before reserving the device, into a private run
directory:

```sh
apk="${state:?}/$app.apk"
sha256=$(node tooling/verify/development-apk.ts download "$app" "$apk") || exit 1
```

The downloader matches the app's native fingerprint and checksum. If the fingerprint is missing, check
the Android development APKs workflow on main; changed native inputs need a matching build.

Install the APK. Run `node .agents/skills/verify-mobile/cli.ts --app "$app" remote-launch`: it prints a free
port, then the arguments for `agent-device`, one per line. Start Metro in the app's mobile directory with
`pnpm exec expo start --dev-client --localhost --port "$port"` and forward the same device port to it. When
Metro runs on the machine that hosts the emulator, that is `adb -s "$serial" reverse "tcp:$port" "tcp:$port"`,
through the launcher's own `adb` if it wraps one. Cold-start the package with the printed arguments. Keep the
connection open through the journey, and read the Metro logs for local events.

Expo's development menu can cover the app on the first launch; `back` closes it. A snapshot taken right after
a screen opens can be nearly empty, so take it again before calling the screen broken.

For Portuguese on a disposable Android 16 device, use Settings → System → Language & region → System
Languages, add Português → Brasil and move it above English. Reopen the app and restore any sample state
the relaunch lost.

Stop your Metro and forwarding processes and release the device, even after a failure.
