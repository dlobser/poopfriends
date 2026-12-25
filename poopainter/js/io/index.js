// io: saving, opening, filming, remembering. See png.js / pack.js / container.js for the file format.
import { createBuilder } from './capture.js';
import { createSurfaceKeeper } from './images.js';
import { createOpener } from './open.js';
import { createRecorder } from './recorder.js';
import { createGallery } from './gallery.js';
import { deliver, fileName } from './deliver.js';

const SAVED = ['Saved. Nobody can un-see it now.', 'Saved. It keeps better than the real thing.', 'Bagged and labelled.',
  'Saved. Drop it back in here and it wakes up.'];
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

/** Has the painting changed since it was last saved or opened? */
function createTracker(bus) {
  let saved = 0;
  const t = {
    rev: 0,
    get changed() { return t.rev !== saved; },
    savedAt(rev) { saved = rev; },
    settle() { saved = t.rev; },
    touch() { t.rev++; },
  };
  const bump = () => { t.rev++; };
  bus.on('stroke:start', bump);
  bus.on('stroke:end', bump);
  bus.on('flush:start', bump);
  bus.on('flush:end', bump);
  bus.on('action', (id) => { if (id === 'undo' || id === 'redo') bump(); });
  bus.on('doc', () => t.settle());
  return t;
}

export function init(app) {
  const { bus, actions } = app;
  const toast = (text, kind) => bus.emit('toast', text, { kind });
  const track = createTracker(bus);
  const surface = createSurfaceKeeper(app);
  const builder = createBuilder(app, surface);
  const opener = createOpener(app, surface, track);
  const recorder = createRecorder(app);
  const { gallery, restore } = createGallery(app, builder, opener, track, recorder);

  let saving = false;
  async function save(live) {
    if (saving) { toast('Still saving. You cannot rush these things.', 'info'); return false; }
    saving = true;
    let rev = 0;
    try {
      // deliver() must be reached in the same tick as the click, so nothing is awaited before it
      const make = builder.build({ live, onCapture: () => { rev = track.rev; } }).then((r) => r.blob);
      toast('Saving...', 'info');
      const how = await deliver({ name: fileName('png'), type: 'image/png', what: live ? 'Living painting' : 'Picture', make });
      if (how === 'cancelled') { toast('Holding it in, then.', 'info'); return false; }
      if (!app.audio.stub) app.audio.oneShot('shutter', {});
      if (live) track.savedAt(rev);
      toast(live ? pickOne(SAVED) : 'Saved, flat. Dead as a doormat.', 'good');
      return true;
    } catch (err) {
      console.error('[io] save', err);
      toast('It would not come out. Try saving again.', 'bad');
      return false;
    } finally { saving = false; }
  }

  actions.register('save-png', () => save(true));
  actions.register('save-flat', () => save(false));
  actions.register('open', (arg) => (arg instanceof Blob ? opener.open(arg) : opener.pick()));
  actions.register('record', () => recorder.toggle());
  bus.on('ready', () => { restore(); });

  return {
    savePNG: ({ live = true } = {}) => builder.build({ live }).then((r) => r.blob),
    open: (file) => opener.open(file),
    gallery,
    get recording() { return recorder.recording; },
  };
}
