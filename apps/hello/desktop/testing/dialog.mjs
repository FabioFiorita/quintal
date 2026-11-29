import { app, dialog } from "electron";

const location = process.env.HELLO_DESKTOP_SAVE_PATH;
dialog.showSaveDialog = async () =>
  location ? { canceled: false, filePath: location } : { canceled: true, filePath: "" };

// The contract runner calls the real preload bridge in the real renderer.
const input = process.env.HELLO_DESKTOP_BRIDGE_INPUT;
if (input) {
  app.on("browser-window-created", (_event, window) => {
    window.webContents.once("did-finish-load", async () => {
      try {
        const result = await window.webContents.executeJavaScript(
          `window.helloPlatform.exportGreetings(JSON.parse(${JSON.stringify(input)}))`,
        );
        console.log(`HELLO_EXPORT_RESULT=${JSON.stringify(result)}`);
        app.exit(0);
      } catch (error) {
        console.error(error);
        app.exit(1);
      }
    });
  });
}

await import(new URL("./main.mjs", import.meta.url).href);
