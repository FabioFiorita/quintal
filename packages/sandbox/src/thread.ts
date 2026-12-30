import { parentPort, workerData } from "node:worker_threads";
import { serveOnPort } from "./serve.ts";

parentPort?.postMessage(await serveOnPort(workerData as string));
