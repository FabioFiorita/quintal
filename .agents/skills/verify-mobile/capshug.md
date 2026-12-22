# Verify Capshug mobile

Use `--app capshug` with the [verify-mobile skill](SKILL.md). The app opens on Today. Screen specs
already cover most wording and rules, so spend device time on what they can't show: layout, native
pickers, sheets, the keyboard, swipes, notifications and the two languages in light and dark.

## Sample data

The app starts signed in as `you@example.com` (password `a-local-password`) with the medicines in
`apps/capshug/mobile/src/development-medicines.ts`, one per state. Whatever time the check runs:

- **Atenolol** is due 3 hours ago (missed), 1 hour ago (late) and in 2 hours (early).
- **Paracetamol**, every 8 hours, has a dose about 7 h 30 min late.
- **Losartana** has 12 weeks of history, so Progress and Your rhythm show real numbers.
- **Aerolin, Dipirona and Pomada de calêndula** are taken when needed.

The samples and the subscription live in memory and are shared by every local account, so a new
account also sees them, already subscribed; use Developer → New account instead. Restarting the app
brings them back. Account emails, such as the reset link, are in the log under `CAPSHUG_ACCOUNT_EMAIL`.
Verbs follow the medicine's form, so a cream says Use and an injection says Inject where a pill says Take.

## First run, sign-in and paywall

- **First run**: Developer → New account, then Settings → Sign out opens the welcome. Get started
  leads to Create your account. A new email stops on Check your email, whose link a development build
  can't open, so go back through I already have an account and sign in as `you@example.com`. Buying a
  plan then opens Today with the first run's medicine from its next dose time. If today's times have
  passed, it shows only on Medicines. Restore purchases also opens Today.
- **Create your account**: without the box ticked, Apple, Google and email all refuse with one
  sentence under the box. The Privacy Policy opens and comes back.
- **New account that buys a plan**: Add medicine opens by itself; closing it shows the empty Today.
- **Lapsed**: Today, Medicines, History and Progress still read. Take, Skip, a row in Done, adding and
  editing open the paywall and change nothing. Buying a plan brings every change back, and
  `integrations` shows `purchase_started` then `purchase_completed`.
- **Lapsed after an import**: up to two medicines keep tracking for free; with more, Today says to
  archive down to two.
- **Two-step sign-in**: turn it on under Settings → your name. The code is `123456`.
- **Forgot password?** logs the link only; the local link has no server behind it.

## Today

- **Header**: the date alone, with no dose count. "All done for today" shows only with nothing left or
  missed, and a day with nothing to take names the next dose.
- **Dose rows**: the strength follows the name in grey and each other fact has its own line. Tapping
  the name opens the medicine's page inside the Today tab, and swipe back returns. A row in Done opens
  Edit dose instead.
- **Later times** fold to one line each. Five later doses or fewer start open; with more, only the
  soonest does, and only when nothing is due now.
- **Took all** shows with two or more doses due now, unless one is very late and needs its own answer.
- **Early**: Take on Atenolol in 2 hours asks first. **Very late**: Paracetamol offers Take anyway or
  Skip and wait for the next dose's time. **Missed**: Took it asks for the time and refuses a later one.
- **Undo** lasts about 10 seconds, or until you scroll, act on another dose or come back later.
  It also returns the stock.
- **Stock**: Take pops a bubble on the pack, Skip doesn't, and Omeprazol (out of stock) can still be taken.
- **Snooze** (5 or 15 minutes) is on the Due now card and on the reminder notification.
- **When needed**: Take asks how many. Puffs, mL and g start empty.
- **Left open**, Today updates by itself: a later dose comes due at its time, turns late after
  30 minutes, and midnight brings the new day.
- **Offline**: Take, Skip, Snooze and When needed show "Will sync" and keep the tapped time. Undo puts
  the dose and its stock back, and both changes are sent when the phone is online again.

## Medicines

- **Packs**: counted forms show bubbles (Losartana: 24 full, 6 popped); large counts, mL, g and puffs
  show a level. Metformina is low, Omeprazol is out, Dipirona isn't counted, Clonazepam is paused and
  faded, Prednisona is finished, Amoxicilina shows its last day. The long Losartana Potássica name wraps.
- **Order**: soonest next dose first, then as-needed, paused and finished by name.
- **Actions**: long press or ⋯ has all of them; swiping left has Pause or Resume, Archive and Delete.
  Delete asks first. Edit has no Delete.
- **Pause → Until a date** starts on tomorrow at 08:00 and resumes on its own.
- **Refill** starts on today's date with an optional price in the phone's currency, which the next
  refill offers again. **Correct stock** starts with the current count.
- **Treatment limit**: × clears the last day, and a past day is refused.
- **Offline**: the list stays, and Refill, Archive, Add and Edit say they need a connection. The form
  keeps what was typed.

## Add medicine

- **+** opens three ways, Photo first, with Continue pinned at the bottom. Each way is its own screen
  with swipe back.
- **Describe or dictate** is a chat. Say it fills in "Losartana 50 mg, 1 comprimido às 8h e às 20h".
  The local answers in `src/development-drafts.ts` know Losartana, Metformina and Vitamina D, times like
  "8h" and amounts like "1 comprimido" or "1 de cada". Leave the times or the amount out to be asked for
  them. With a medicine on its card, "às 9h" changes the first one, "tira a metformina" removes one, and
  any message ending in "?" is answered as a question about health.
- **In the chat**, check the pinned button and the field above the keyboard, the newest message in view
  after each answer, Add a time with the system picker, Edit and back, and one card against several.
- **Photo** answers in turn: one medicine, a prescription with three, then Dipirona with no dose or
  time, which opens without errors. Confirm marks both and saves nothing until they are set.
- **While it reads**, the photo stays on screen over a progress bar, and the chat shows one in its
  answer. The local answer arrives almost at once, so hold `draftMedicines` in `src/development.ts` for a few seconds to see it.
- **Enter by hand**: the form changes the unit (mL, puffs, g). Try set times, every N days, weeks,
  months or years, breaks (21 on, 7 off), every few hours, after the last dose, as needed, and a
  second schedule. A missing name, a dose that isn't a number and a repeated time each show under
  their field. Empty stock saves as "Not counting".
- **Dates and times** use the system picker: a dialog on Android, the compact picker on iPhone. An
  empty last day stays empty until Done or OK. TalkBack and VoiceOver read each field's name and value.
- **12- or 24-hour time** follows the phone in both languages. On Android run
  `adb shell settings put system time_12_24 12` (or `24`): left on "Use locale default", it follows
  the app's language instead.
- **Closing**: adding by hand or confirming a reading closes the whole sheet onto Medicines, and
  closing it early adds nothing.

## History, Progress and Settings

- **History** shows one day with its doses and refills. **Progress** switches between Your
  rhythm, with Achievements, and Report, with the charts and Share report.
- **Tabs**: SF Symbols on iPhone and iPad, Material Symbols on Android. On Android the selected tab
  shows only by its violet icon and label, with no pill behind it.
- **Settings → your name**: name, ways to sign in, password, two-step, devices and Delete account,
  which asks twice. Android lists Apple only when the account already has it.
- **Devices** lists this phone and a sample iPad. Signing the others out keeps this phone's reminders on.
- **Reminders** shows the permission with a way to turn it on, and the alert switches. Android has no
  old-app reminders to clear, so check REM-17 on an iPhone.

## Medicines from before the update

Developer → Old app data has these fixtures: **5.0.1** (5 medicines, 9 doses, 2 refills and 2 badges,
with one row changed to fit and one left behind), **5.0.0** (the same in the older layout), **Untidy**
(10 change to fit, 5 left behind), and two whose medicines wait on the phone with nothing sent:
**Skipped the move to 5.0** and **Updated from 4.x, never opened 5.0**.

## Sheets

Correct stock, Treatment limit, Pause → Until a date, Took it and When needed → Take open at the
height of their content. Check the outline in dark mode, that Save stays above the keyboard, and that
saving a wrong value grows the sheet without hiding Save. Delete on Edit dose and Edit refill scrolls
with the fields.
