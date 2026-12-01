# Greetings

A greeting records a name and when it was created. Start a fresh run and use the verify CLI's `request` command.

| Request                                                                          | Expected result                                                                |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `GET /greetings` on a fresh run                                                  | 200 and `[]`.                                                                  |
| `POST /greetings '{"name":"  Ada   Lovelace  "}'`                                | 201 with a UUID, the normalized name `Ada Lovelace`, and an ISO UTC timestamp. |
| `GET /greetings` after creation                                                  | 200 with the same greeting in the array.                                       |
| `POST /greetings '{"name":""}'`, a whitespace-only name, or an 81-character name | 400 and `{"error":"invalid_greeting"}`. The list stays the same.               |
| `POST /greetings '{}'`, `'{"name":42}'`, or malformed JSON such as `'{"name":'`  | 400 and `{"error":"invalid_greeting"}`. The list stays the same.               |
| `POST /greetings` with an 80-character name after normalization                  | 201 with the normalized name.                                                  |
| `GET /greetings` after creating at least 51 greetings with distinct names        | 200 with the 50 newest, newest first. The earliest greeting is absent.         |

Start a second run while the first still contains a greeting. Confirm that
`GET /greetings` returns an empty list on the second run and that stopping
the second run leaves the first healthy with its records intact.
