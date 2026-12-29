// PooToones entry point (a copy of Scraggle Band, /music, in clay and with bodily sounds: see CONTRACT.md): builds `app`, then hands it to every feature's init(app).
// app = { store, bus, blobs, art, audio, model, els }   (PLAN.md section 7)
// plus: app.presets   the { presetFor, isPreset, presetFamily } helpers below
//       app.audition  plays a throw-away project without touching the real one (js/demos/audition.js)
//       app.io        save a band or a song to a file, load one back in (js/io/actions.js)
//       app.cool      { on(), set(on) }: do less, so that a phone stays cool (js/core/cool.js)
//       app.swept     a promise: the start-up sweep of unused sounds and photos has finished

import { art, audio } from './deps.js';
import { createBus } from './core/bus.js';
import { createStore, STORAGE_KEY } from './core/store.js';
import { createBlobs } from './core/blobs.js';
import * as model from './core/model.js';
import { sweepBlobs } from './core/gc.js';
import { createCool } from './core/cool.js';
import { startWithDemo, isUntouchedStart } from './demos/index.js';
import { createAudition } from './demos/audition.js';
import { createBandIO } from './io/actions.js';

import * as shell from './ui/shell.js';
import * as transport from './ui/transport.js';
import * as picker from './ui/picker.js';
import * as sequencer from './ui/sequencer.js';
import * as tray from './ui/tray.js';
import * as drag from './ui/drag.js';
import * as stage from './stage/index.js';
import * as tools from './tools/index.js';
import * as studio from './record/studio.js';
import * as chain from './chain/index.js';
import * as pad from './ui/pad.js';

// PooToones: the clay art module may need a moment (a WebGL context, its first pictures) before it can answer.
if (art.ready) { try { await art.ready; } catch (err) { console.error('[main] art.ready failed', err); } }

const $ = (id) => document.getElementById(id);

const bus = createBus();
const blobs = createBlobs();
const cool = createCool(bus);

// Built-in instruments take their family's default preset from whichever audio module is plugged in,
// and stored presets the current audio module does not know are repaired the same way. A note's own
// preset is checked against the audio module's own table (presetFamily), not guessed from its id.
// The preset tables are plain data exported by the audio module, filled in when it is imported, so
// they are there before init() and before any AudioContext: a project read at start-up (revive, just
// below) is normalised with the real tables.
const presets = {
  presetFor: (character) => audio.FAMILIES[model.familyOf(character)]?.[0] ?? null,
  isPreset: (id) => Object.prototype.hasOwnProperty.call(audio.PRESETS, id),
  presetFamily: (id) => (Object.prototype.hasOwnProperty.call(audio.PRESETS, id) ? audio.PRESETS[id]?.family : undefined),
};
// A brand-new project (nothing saved yet, or a save from another version) opens on the simplest demo
// song, so the first thing a kid hears was composed on purpose. A saved project is never touched.
const demoDeps = { model, presets };
const revive = (raw) => {
  const project = model.normalizeProject(raw, presets);
  const saved = !!raw && typeof raw === 'object' && raw.v === model.VERSION;
  return saved ? project : startWithDemo(project, demoDeps);
};
const store = createStore({ bus, key: STORAGE_KEY, revive });
const audition = createAudition({ store, audio, bus });

const els = {
  app: $('app'),
  stage: $('stage'),
  seq: $('seq'),
  chainView: $('chainView'),
  tray: $('tray'),
  toolsDrawer: $('toolsDrawer'),
  lockShelf: $('lockShelf'),
  transport: $('transport'),
  btnStudio: $('btnStudio'),
  btnPlay: $('btnPlay'),
  btnMovie: $('btnMovie'),
  btnLock: $('btnLock'),
  overlay: $('overlay'),
};

const app = { store, bus, blobs, art, audio, model, els, presets, audition, cool };
app.io = createBandIO(app, {
  isFresh: (project) => isUntouchedStart(project, demoDeps),
  backdrops: art.BACKDROPS.map((b) => b.id),
});

// The engine reads the project through the audition, which hands over the real one unless a demo is being listened to.
audio.init({ getProject: audition.getProject, emit: bus.emit, loadBlob: blobs.get, thrifty: cool.on });

const features = { shell, transport, picker, sequencer, tray, drag, stage, tools, studio, chain, pad };
for (const [name, feature] of Object.entries(features)) {
  try { feature.init(app); } catch (err) { console.error(`[main] ${name}.init failed`, err); }
}

// Sounds and photos that nothing uses any more (deleted or undone in an earlier visit) go now, before
// anything can be recorded or undone. See js/core/gc.js.
app.swept = sweepBlobs(app);

window.__app = app;      // for testers and the console
