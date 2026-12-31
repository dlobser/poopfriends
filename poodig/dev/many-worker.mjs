import { parentPort, workerData } from 'node:worker_threads';
import { many } from './run.mjs';
parentPort.postMessage(many(workerData));
