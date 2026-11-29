# Hello mobile feature map

Verify on an Android emulator and record the profile used. iOS is out of scope.

| State                | How to reach it                                       | Expected                                                                     |
| -------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------- |
| Empty                | `v open` on a fresh run                               | The form is available and the list is empty.                                 |
| Loaded               | In a real run, type Ada in Name and tap Add greeting. | The real Worker saves the greeting and the screen displays “Hello, Ada!”     |
| Invalid name         | Tap Add greeting with an empty field.                 | The length message appears beside the field.                                 |
| Loading              | `v open loading`.                                     | Loading remains visible while the first request is held.                     |
| Failed and retry     | `v open load-failure`, then tap Retry.                | The error and Retry are visible, followed by the empty list after retry.     |
| Submitting           | `v open submitting`, type Ada, and tap Add greeting.  | The button remains the same size and is disabled while submission is held.   |
| Long name            | `v open long-name`.                                   | The 80-character name stays inside the card and wraps when space is limited. |
| Brazilian Portuguese | `v open pt-BR`.                                       | The same loaded screen displays “Saudações” and “Olá, Ada Lovelace!”         |

The development fixtures use the local client to control transient states and the Portuguese locale.
Normal launches get their language from the Android device. Capture each state
with the bound driver and retain the transcript. Verify creation in real mode
before evaluating the local fixtures.

## Analytics

Start verification without `EXPO_PUBLIC_POSTHOG_KEY` to use the development
recorder. Use `v analytics` after opening the app to see `screen_viewed` with
`screen: "greetings"`. After creating Ada, it also contains one
`greeting_created` for the same screen, with no name field. A rejected
name or a held submission produces no creation event.

A configured key selects PostHog. Release startup requires the key. The
shared contract tests use the real mobile SDK with an intercepted HTTP
transport, and the release export check verifies the adapter ships without
the development recorder. Delivery to PostHog remains unverified until a
project key is available.
