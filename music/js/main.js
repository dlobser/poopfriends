// Scraggle Band entry point: builds `app`, then hands it to every feature's init(app).
// app = { store, bus, blobs, art, audio, model, els }   (PLAN.md section 7)

import { art, audio } from './deps.js';
import { createBus } from './core/bus.js';
import { createStore, STORAGE_KEY } from './core/store.js';
import { createBlobs } from './core/blobs.js';
import * as model from './core/model.js';
import { sweepBlobs } from './core/gc.js';

import * as shell from './ui/shell.js';
import * as transport from './ui/transport.js';
import * as picker from './ui/picker.js';
import * as sequencer from './ui/sequencer.js';
import * as tray from './ui/tray.js';
import * as drag from './ui/drag.js';
import * as stage from './stage/index.js';
import * as tools from './tools/index.js';
import * as voice from './record/voice.js';
import * as face from './record/face.js';
import * as chain from './chain/index.js';

const $ = (id) => document.getElementById(id);

const bus = createBus();
const blobs = createBlobs();

// Built-in instruments take their family's default preset from whichever audio module is plugged in,
// and stored presets the current audio module does not know are repaired the same way.
const presets = {
  presetFor: (character) => audio.FAMILIES[model.familyOf(character)]?.[0] ?? null,
  isPreset: (id) => Object.prototype.hasOwnProperty.call(audio.PRESETS, id),
};
const store = createStore({ bus, key: STORAGE_KEY, revive: (raw) => model.normalizeProject(raw, presets) });

const els = {
  app: $('app'),
  stage: $('stage'),
  seq: $('seq'),
  chainView: $('chainView'),
  tray: $('tray'),
  toolsDrawer: $('toolsDrawer'),
  lockShelf: $('lockShelf'),
  transport: $('transport'),
  btnMic: $('btnMic'),
  btnCamera: $('btnCamera'),
  btnPlay: $('btnPlay'),
  btnMovie: $('btnMovie'),
  btnLock: $('btnLock'),
  overlay: $('overlay'),
};

const app = { store, bus, blobs, art, audio, model, els };

audio.init({ getProject: store.get, emit: bus.emit, loadBlob: blobs.get });

const features = { shell, transport, picker, sequencer, tray, drag, stage, tools, voice, face, chain };
for (const [name, feature] of Object.entries(features)) {
  try { feature.init(app); } catch (err) { console.error(`[main] ${name}.init failed`, err); }
}

// Sounds and photos that nothing uses any more (deleted or undone in an earlier visit) go now, before
// anything can be recorded or undone. See js/core/gc.js.
app.swept = sweepBlobs(app);

window.__app = app;      // for testers and the console
