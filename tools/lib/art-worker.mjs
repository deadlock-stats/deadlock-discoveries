/** Reads one share of the art files on its own thread: together they print about a gigabyte of text. */
import { parentPort, workerData } from "node:worker_threads";

import * as readers from "./art.mjs";
import { eachFile } from "./media.mjs";

const { cli, args, reader } = workerData;
const found = {};
await eachFile(cli, args, (path, text) => {
  if (text.includes("Data for block")) found[path] = readers[reader](text);
});
parentPort.postMessage(found);
