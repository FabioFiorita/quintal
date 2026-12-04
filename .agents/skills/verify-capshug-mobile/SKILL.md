---
name: verify-capshug-mobile
description: Verify the Capshug phone app on an Android emulator with a development build, Metro and a bound agent-device command, in both languages and light and dark.
---

# Verify Capshug mobile

Capshug ships on iPhone and iPad. Android doesn't ship, but the Android emulator on
Linux is the everyday check for what the phone app shares across platforms. Open an
emulator in T3's Device panel first (`device_list`, then `device_open`); it boots the
emulator and returns an agent-device command bound to it. With more than one emulator
booted, set `CAPSHUG_MOBILE_SERIAL` to the one you opened. One run uses the emulator at a
time: if another product's run holds it, wait for it.

`start` builds the development APK (the native build is skipped when the lockfile,
`app.config.ts` and `package.json` are unchanged), installs it, forwards Metro's port
and starts Metro. The build refuses to start above a one-minute load of 10.

```sh
cli=.agents/skills/verify-capshug-mobile/cli.ts
run=capshug-review
e=".verify/evidence/$run"
v() { node "$cli" "$@" --run "$run"; }
v doctor
v features
v start
printf '["%s"]' "<agent-device path from device_open>" > ".verify/$run-driver.json"
v bind ".verify/$run-driver.json"
v open
v snapshot
v screenshot "$e/medicines-en-light.png"
v integrations
v language pt-BR
v open
v scheme dark
v screenshot "$e/medicines-pt-br-dark.png"
v scheme light
v language en
v close
v stop
```

If Expo opens its development menu on first launch, use `v tap Close`.

`features` prints what the app's code defines: its screens, each language's titles,
the analytics events and the error report fields. In development the app uses the
local client and integrations: it starts signed in as `you@example.com`, whose
password is `a-local-password`, with the sample medicines in
`apps/capshug/mobile/src/development-medicines.ts`, one for each state the Medicines
screen shows. `integrations` prints the analytics events and
error reports it recorded, read from the app's log. Account emails, such as the reset
link, are written to the log with the `CAPSHUG_ACCOUNT_EMAIL` prefix.

## Feature map

Check each entry in English and Brazilian Portuguese, light and dark.

| Screen                                                         | Check                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Medicines (`/`)                                                | Each sample medicine is a pack. Losartana shows 24 full and 6 popped bubbles. Vitamina D (90), the syrup (mL), the cream (g) and Aerolin (puffs) show a level.                                                                                                                                                                           |
| Medicines, running low                                         | Metformina (9 left, twice a day) has an amber border, "Stock runs out in 4 days" and Refill. Omeprazol says "Out of stock" with Refill.                                                                                                                                                                                                  |
| Medicines, states                                              | Dipirona says "Not counting". Clonazepam says "Paused" with a faded pack. Prednisona says "Treatment finished". Amoxicilina says "Treatment ends" with its last day and the days left.                                                                                                                                                   |
| Medicines, long name and many                                  | The long Losartana Potássica name wraps to two lines, and the list scrolls through every sample.                                                                                                                                                                                                                                         |
| Medicines, order                                               | Scheduled medicines come first, then as-needed, paused and finished ones by name. This version can't work out dose times yet (#209), so scheduled medicines are in name order here; the server sorts them by next dose.                                                                                                                  |
| Medicines → long press or ⋯                                    | Offers Edit, Refill, Correct stock, Treatment limit, Pause (Resume when paused), Archive and Delete. Pause asks "Until I resume" or "Until a date". Archive takes the pack off the list. Delete asks first.                                                                                                                              |
| Medicines → swipe left on a pack                               | Offers Pause or Resume, Archive and Delete. Pause asks the same as the long press. Delete asks first.                                                                                                                                                                                                                                    |
| Medicines → + in the header, or Add medicine on the empty list | Opens Add medicine. Name, form, strength, stock, color, schedules, reminder, last day and notes are on one screen. Three times in the first block and a last day 6 days ahead save as one schedule; the pack shows the stock and "Treatment ends" with that day.                                                                         |
| Add medicine, forms and units                                  | Choosing Liquid makes the dose column say "Dose in mL" and the stock ask in mL; Inhaler says puffs, Cream and Powder say g, Injection stays counted.                                                                                                                                                                                     |
| Add medicine, schedules                                        | Each kind saves: At set times (several times, a different dose at each), every N days, weeks (with Mon, Wed and Fri chosen), months or years, Take breaks (21 on, 7 off) on a daily schedule, Every few hours, After the last dose and As needed. Add another schedule adds a second block; a later start date and a label save with it. |
| Add medicine, problems                                         | Saving without a name, with a dose that isn't a number, with an added time left on "Choose a time", or with the same time twice says what to fix under that field and saves nothing. An empty stock saves as "Not counting".                                                                                                             |
| Date and time fields                                           | Tapping a date or time opens the system picker: the dialog on Android, the compact picker on iPhone. Times show in 12 or 24 hours as the phone is set, and TalkBack or VoiceOver reads each field's name and value. An added time says "Choose a time" until one is picked.                                                              |
| Add medicine and Edit offline                                  | A note says saving a medicine needs a connection; Save says the change needs one and keeps what was typed.                                                                                                                                                                                                                               |
| Medicines → Edit                                               | Opens the medicine as saved. Changing 08:00 to 09:00 and saving closes the screen. Delete medicine asks first, then closes the screen and the pack is gone.                                                                                                                                                                              |
| Medicines → Treatment limit                                    | Shows the last day ("Choose a date" when there is none) and, for a counted stock, the amount to stop at. Saving a last day shows "Treatment ends" on the pack; the × beside the day clears it, and saving then removes it. A day before today says to choose today or a later day.                                                       |
| Medicines → Pause → Until a date                               | Starts on tomorrow at 08:00. Saving pauses the pack, and it resumes on its own at that moment.                                                                                                                                                                                                                                           |
| Medicines → Refill                                             | Asks how many (in mL for the syrup), the purchase date (today to start with) and an optional price in the phone's currency. After a priced refill, the next one offers the same price. Refill 30 on Metformina turns its pack back to normal.                                                                                            |
| Medicines → Correct stock                                      | Starts with the current count. Saving 12 on Losartana shows 12 full and 18 popped bubbles and "Stock runs out in 12 days".                                                                                                                                                                                                               |
| Medicines offline                                              | Turn off the emulator's network: the list stays, a note says refills and other changes need a connection, and Archive says it needs one.                                                                                                                                                                                                 |
| Medicines → account button                                     | Opens Account.                                                                                                                                                                                                                                                                                                                           |
| Account                                                        | Shows the signed-in email and whether it's confirmed.                                                                                                                                                                                                                                                                                    |
| Account → Turn on two-step sign-in                             | Asks for the password, shows the key and the authenticator link, takes code `123456`, then shows the backup codes. Turn off asks for the password again.                                                                                                                                                                                 |
| Account → Sign out                                             | Asks first; Cancel keeps you signed in; Sign out opens the sign-in screen.                                                                                                                                                                                                                                                               |
| Account → Sign out everywhere                                  | Asks first, then opens the sign-in screen.                                                                                                                                                                                                                                                                                               |
| Account → Delete account                                       | Says it deletes every medicine, dose and refill and can't be undone, offers only Cancel and Delete account, then opens the sign-in screen.                                                                                                                                                                                               |
| Sign in                                                        | A wrong password says the email and password don't match; the local password opens Medicines; analytics records `signed_in`.                                                                                                                                                                                                             |
| Sign in → Create an account                                    | A new email opens Medicines, and Account shows the email unconfirmed; a taken email says so under the field.                                                                                                                                                                                                                             |
| Sign in → Forgot password?                                     | Says a link is on its way and logs the reset email. The page that sets the new password isn't built yet, so the link itself can't be checked.                                                                                                                                                                                            |
| Sign in with two-step on                                       | Asks for the code after the password; a wrong code says so; `123456` opens Medicines.                                                                                                                                                                                                                                                    |

Today and the paywall aren't built yet. Taking a dose isn't in the local client, so
"Take on Today → a popped bubble" waits for Today; Correct stock down shows popped bubbles meanwhile.

Keep screenshots and recordings outside the run directory, and attach them to the PR
with `gh pr create --attach`; never commit them.

## Before the pull request

Run the [ui-review skill](../ui-review/SKILL.md) on every screen the change touches, as
the final pass: it renders each one with the commands above, across its states, and
cuts what people do not need.
