# A phone on another machine

`v start` needs a phone that an adb server on this machine sees. For any other phone, such as an iOS
Simulator on a Mac, do its steps by hand:

1. For an x86_64 emulator, `node tooling/verify/development-apk.ts download "$app" "$apk"` writes CI's client
   to a new file. For iOS, use a build that matches the native inputs.
2. `v remote-launch` prints a free port, then the arguments for `agent-device`, one per line.
3. Start Metro in the app's mobile folder: `pnpm exec expo start --dev-client --localhost --port "$port"`.
   Forward the same port on the device to it.
4. Open the app with the printed arguments. They turn off what Expo puts over it. A snapshot taken right
   after a screen opens can be nearly empty, so wait for a text you expect.

Read Metro's output for local events. Stop your Metro and forwarding, and release the device, even after a
failure.
