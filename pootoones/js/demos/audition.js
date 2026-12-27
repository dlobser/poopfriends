// Listening to something that is not in the project (a demo on the shelf) without changing the project.
//
// The sound engine asks for the project afresh for every step it plays (js/audio/engine.js). While an
// audition runs it is handed a throw-away project instead of the real one, so the store, the undo
// history and what is saved are never touched, and stopping puts everything back by itself.
//
//   const audition = createAudition({ store, audio, bus })
//   audio.init({ getProject: audition.getProject, ... })       // js/main.js
//   audition.start(project, mode)   play `project` ('song' loops its current part, 'chain' plays its current song)
//   audition.stop()                 stop, and hand the real project back
//   audition.active()               true while the engine is playing a throw-away project
// Anything else that stops the music (the space bar, the tab going out of sight) ends the audition too.
// Sends 'audition' { on } on the bus.

export function createAudition({ store, audio, bus }) {
  let project = null;

  function end() {
    if (!project) return;
    project = null;
    bus.emit('audition', { on: false });
  }
  bus.on('transport', (e) => { if (!e?.playing) end(); });

  return {
    getProject: () => project ?? store.get(),
    active: () => project !== null,
    start(next, mode = 'song') {
      if (!next) return false;
      const was = project !== null;
      project = next;
      // (never inside the one-bar loop of a zoomed board; a play() over music that is running restarts it
      // without a "stopped" event)
      audio.play(mode, { loop: false });
      if (!was) bus.emit('audition', { on: true });
      return true;
    },
    stop() {
      if (!project) return;
      if (audio.isPlaying()) audio.stop();      // the 'transport' event ends the audition
      end();
    },
  };
}
