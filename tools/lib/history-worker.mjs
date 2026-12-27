/** Follows one table through all versions on its own thread. */
import { parentPort, workerData } from "node:worker_threads";

import { followTable } from "./history.mjs";

const { folder, head, table } = workerData;
parentPort.postMessage(await followTable(folder, head, table));
