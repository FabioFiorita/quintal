import { startDaemon } from "@porcelain/daemon/start";

delete process.env.ELECTRON_RUN_AS_NODE;

const appImage = process.env.APPDIR;
if (appImage) process.env.PORCELAIN_WEB_DIR ??= `${appImage}/resources/app.asar/renderer`;

try {
  const { url, stop } = await startDaemon({});
  process.send?.({ url });
  process.once("disconnect", stop);
  process.channel?.unref();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
