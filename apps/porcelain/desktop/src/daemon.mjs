import { startDaemon } from "@porcelain/daemon/start";

delete process.env.ELECTRON_RUN_AS_NODE;

try {
  const { url, stop } = await startDaemon({});
  process.send?.({ url });
  process.once("disconnect", () => void stop());
  process.channel?.unref();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
