# Remote Android with Simlock

Use a disposable Android emulator when the environment provides Simlock and the
`cloud-install-apk` upload adapter. Use this path instead of the local SDK commands
or older inline environment recipes. Never use a personal phone for this flow.

From the checkout root, start a **dedicated Bash session** for one app. Activate
the environment in that shell, then run these commands there. Keep it open for
the whole journey. A single script works too, with the journey after setup.

```bash
app=tastik # or capshug
node .agents/skills/verify-mobile/cli.ts --app "$app" features
source .agents/skills/verify-mobile/remote.sh --app "$app"
ad snapshot -i
```

The helper uses the provided HTTPS origin and managed secret. Keep shell tracing
off. It checks the public APK and SHA-256 against this checkout's native fingerprint
before leasing a Pixel 8. Set `SIMLOCK_MODEL` before sourcing for another compatible
x86_64 model. If the client is missing, check the Android development APKs workflow
on main. For changed native inputs, hand off to a local build. Never substitute an
older APK.

The helper installs the app, starts Metro with local adapters, waits for the
reverse tunnel and launches the development client. Use the bound `ad` command
throughout. Let the first bundle finish. If Expo shows Reload and DevTools,
use `ad back` once and inspect again. Check for app errors before capturing evidence.
Keep Metro alive until the screen and its assets finish loading. Inspect
`$state/metro.log` for app events and `$state/tunnel.log` for forwarding.
Opening a localhost URL through `ad open` can replace the tunnel.

## Check the journey

Use the feature map and product notes. Take new snapshots after navigation and
use their references with `ad tap`. Save evidence outside the temporary state.

```bash
e=".verify/evidence/$session"
mkdir -p "$e"
ad settings appearance light
ad screenshot "$e/home-en-light.png"
ad settings appearance dark
ad screenshot "$e/home-en-dark.png"
```

Check English first. To switch to Brazilian Portuguese on the disposable Android
16 Pixel, use `ad open com.android.settings` and `ad snapshot -i`.

1. Scroll to System → Language & region → System Languages → Add a language.
2. Run `ad scroll down --until 'text=Português' --max-passes 24`. Select Português,
   choose Brasil, then check which language is first.
3. If English is still first, use `ad screenshot "$e/languages.png"` to locate the
   right-hand drag handle beside Português (Brasil). Use
   `ad gesture pan <handle-x> <handle-y> 0 <negative-dy> 840` to drag it above
   English. Confirm Change. Check for “Português (Brasil), Idioma do sistema”.
4. Run `reopen` to launch the app again on this Metro port. Check actual app copy
   against the feature map. Repeat the journey in light and dark and save evidence.
   A relaunch can reset local fixtures.

Finish recordings before typing `exit` in this shell. Exit also runs cleanup on
script failure. The helper stops its processes, closes the session and checks
that its lease and device are gone. If interrupted, inspect only the printed
run ID. Never release all leases or select a device by list position.
