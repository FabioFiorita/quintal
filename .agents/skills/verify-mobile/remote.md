# Remote Android

Use the device and connection tools supplied by the environment. A managed
launcher may already perform the steps below. Use it once per app and follow
the same feature map, fixtures and evidence requirements as a local run.

For an x86_64 emulator, download a compatible development client before reserving
the device. Use installed workspace dependencies, curl and a new output path
in a private run directory.

```sh
apk="${state:?}/$app.apk"
sha256=$(node tooling/verify/development-apk.ts download "$app" "$apk") || exit 1
```

The downloader checks the app's Expo native fingerprint and verifies the public
prerelease checksum. If the fingerprint is missing, check the Android development
APKs workflow on main. Changed native inputs need a matching build.

Install the verified APK. Run
`node .agents/skills/verify-mobile/cli.ts --app "$app" remote-launch` for a free
port followed by the launch arguments, one per line. Start Metro in the app's
mobile directory with `pnpm exec expo start --dev-client --localhost --port "$port"`
using that port and development defaults. Forward the same device port to Metro,
then cold-start the package with the printed development URL. Keep the connection
open through the journey. Inspect Metro logs for local events.

Check English and Brazilian Portuguese in light and dark mode. On a disposable
Android 16 device, use Settings → System → Language & region → System Languages.
Add Português → Brasil, move it above English and confirm the change. Reopen the
app, check its translated copy and restore any sample state lost on relaunch.

Save evidence outside temporary files. Stop your Metro and forwarding processes
and release your device through the environment. Confirm cleanup even on failure.
