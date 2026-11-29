# Hello desktop feature map

Linux only. A sandboxed verification run is required before a release.

| Scope       | Action                                                                               | Expected                                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Window      | Start, then use `status` and `snapshot`.                                             | The build opens at `hello://app/`. Status records the sandbox and dialog modes.                                                |
| Window      | Create Ada Lovelace and wait for `Hello, Ada Lovelace!`.                             | The greeting appears. Reloading the window keeps it in the list.                                                               |
| Window      | With `start --dialog-fixture`, click Export and wait for `Saved to greetings.json.`. | The file in the run directory contains the displayed greeting as data. Capture the completed state.                            |
| Window      | Run `attempt-outside-navigation`, then `logs` and `snapshot`.                        | The log reports that navigation was blocked and the same greeting remains visible.                                             |
| Native only | With a normal start, click Export and choose a location in the native dialog.        | The dialog saves the JSON at the chosen location and the window reports it. A person or computer-use agent handles the dialog. |
| Native only | Open Export and dismiss the native dialog.                                           | The window returns to idle without a notice and no file is written. A person or computer-use agent handles the dialog.         |

Use `stop` to close Electron and the disposable Worker. The shared bridge suite
covers save and cancellation with an intercepted dialog API in `pnpm check`.
