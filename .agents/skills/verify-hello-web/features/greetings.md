# Greetings

Start a fresh real run with the `v` wrapper from the skill. Repeat using a second run
for 320 px so both journeys begin with empty databases. Open the first path and set
the width with `v viewport 1280 760` or `v viewport 320 760` before taking evidence.

In the commands below, `open` parameters act only in the skill's browser. Loading
and submitting hold one request and forward it to the Worker on `v release`.
Load and save failure reject the first matching request. Retrying uses the real Worker.

| State                  | Reach it with the CLI                                                                                                                               | Expected                                                                                                                                                                                               |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Loading                | `v open '/?verify-state=loading'`, then `v wait 'Loading greetings…'`.                                                                              | Loading status is visible in Recent greetings. No list or empty message yet.                                                                                                                           |
| Empty                  | From loading, `v release` and `v wait 'No greetings yet.'`.                                                                                         | The list is empty. Name and Add greeting remain available.                                                                                                                                             |
| Load failure and retry | `v open '/?verify-state=load-failure'`, then `v wait 'Could not load greetings.'`. Capture the alert and `v click button Retry`.                    | The alert offers Retry. The next request succeeds and shows the empty list on a fresh run.                                                                                                             |
| Invalid name           | With the empty form, `v click button 'Add greeting'`.                                                                                               | The field is invalid and its description says “Enter a name between 1 and 80 characters.” No greeting is added.                                                                                        |
| Submitting             | `v open '/?verify-state=submitting'`, `v fill textbox Name 'Ada Lovelace'`, then `v click button 'Add greeting'`.                                   | Adding… is visible and disabled with the same button dimensions. A second press cannot create a duplicate.                                                                                             |
| Loaded                 | From submitting, `v release`, then `v wait 'Hello, Ada Lovelace!'`.                                                                                 | One greeting appears, the name clears, and Add greeting is enabled. Reloading `/` reads the same record from D1 and the screen translates the greeting using its name.                                 |
| Long name              | Submit 80 consecutive uppercase `W` characters through Name and Add greeting.                                                                       | The newest greeting appears first and wraps, with no horizontal page overflow at 320 px.                                                                                                               |
| Brazilian Portuguese   | `v open '/?verify-locale=pt-BR'` after creating Ada's greeting.                                                                                     | Saudações, Nome, and Adicionar saudação appear. The list says “Olá, Ada Lovelace!”                                                                                                                     |
| Save failure and retry | `v open '/?verify-state=save-failure'`, fill Name with `Grace Hopper`, and click Add greeting. After capturing the alert, click Add greeting again. | “Could not add the greeting. Try again.” appears, and Grace stays in Name. The list and analytics are unchanged. Retry clears the alert and Name, adds Grace once, and records one `greeting_created`. |

For each state, use `v snapshot` and `v screenshot <path>`. Finish with
`v console`, `v errors`, and `v stop`. Document any unexpected errors.

Use `v inspect` to check the Name field's invalid flag and linked description.
Run it before and during submission to compare the button's width
and height. While Adding… is disabled, focus Name with `v click textbox Name`
and press Enter before releasing the request. After release, confirm there is one
Ada greeting. When the 80-character greeting is first in the list, `v inspect`
should report more than one line and matching page and viewport widths.

## Offline client

Start a separate run with `v start --client local`. Open `/`, add a greeting,
and check the list and `v analytics`. Open `/` again to confirm that the
in-memory greeting is cleared on a page reload.

## Desktop platform in the browser

Start a run with `v start --platform desktop`. Create a greeting, then use the
table below. When opening another path, the real client reloads the greeting
from the same local D1 database.

| State     | Reach it with the CLI                                                 | Expected                                                            |
| --------- | --------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Web mode  | Start a separate run with `v start` and open `/`.                     | Export is absent.                                                   |
| Idle      | Open `/` in the desktop platform run.                                 | Export is enabled when the list loads.                              |
| Exporting | Open `/?verify-export=pending` and click Export after the list loads. | Exporting… is visible and disabled.                                 |
| Saved     | From exporting, run `v release-export`.                               | Saved to /Downloads/greetings.json. Export is enabled.              |
| Cancelled | Open `/?verify-export=cancelled` and click Export.                    | Export returns to idle without a notice.                            |
| Failed    | Open `/?verify-export=failed` and click Export.                       | The error offers another attempt through the enabled Export button. |

Use `v viewport 1280 760`, `v snapshot`, and `v screenshot <path>` to capture
the desktop states. The browser stand-in records exports in memory.

## Analytics

Run `v analytics` after opening the page and after each action. The verifier uses
local analytics, which starts a new in-memory record on each page load.

| Action                               | Expected event and properties                                                                                                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navigate to Greetings                | `screen_viewed` with `{"screen":"greetings"}` once per visit.                                                                                                             |
| Save a new greeting                  | `greeting_created` with `{"screen":"greetings"}` once. Rejected names and failed saves add no event.                                                                      |
| Complete an export in desktop mode   | `greetings_exported` with `{"screen":"greetings","count":1}` for one greeting. Cancelled and failed exports add no event.                                                 |
| Catch a render error at the app root | `error_caught` with `{"boundary":"app_root"}`. The translated fallback offers a retry. The browser test injects this failure and verifies that retry restores the screen. |

Analytics records omit greeting names, export locations, and raw exception text.
