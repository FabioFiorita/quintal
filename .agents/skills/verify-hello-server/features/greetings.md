# Greetings

A greeting records a name and its welcome message. Start a fresh run and use the verify CLI's `request` command.

| Request                                                                          | Expected result                                                                                         |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `GET /greetings` on a fresh run                                                  | 200 and `[]`.                                                                                           |
| `POST /greetings '{"name":"  Ada   Lovelace  "}'`                                | 201 with a UUID, the name `Ada Lovelace`, the message `Hello, Ada Lovelace!`, and an ISO UTC timestamp. |
| `GET /greetings` after creation                                                  | 200 with the same greeting in the array.                                                                |
| `POST /greetings '{"name":""}'`, a whitespace-only name, or an 81-character name | 400 and `{"error":"invalid_greeting"}`. The list stays the same.                                        |
| `POST /greetings` with an 80-character name after normalization                  | 201 with the normalized name.                                                                           |
| `GET /greetings` after creating at least 51 greetings with distinct names        | 200 with the 50 newest, newest first. The earliest greeting is absent.                                  |
