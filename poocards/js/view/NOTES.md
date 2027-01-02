# VIEW: what was settled that the contract did not say

- **Joining.** `createViewer({ render, io })`; `io` may instead be given to `open(card, host, { io })`. Without one there is no Copy link or Share button. The page needs `css/view.css` and the clay kit. `flat: true` forces the stand-in without WebGL.
- **`viewer.link` answers a Promise** (packing is asynchronous): `{ url, length, dropped, softened }`. `dropped`: what was left out. `softened`: what travels only as a small picture.
- **Hand-painted poo in a link**: a WebP copy of at most 360 px on its long side, stepping down to 130 until all of a card's fit in 6000 characters together (`PAINT_BUDGET` in `link.js`), given to `io.link.pack(card, { pictures })`. A browser that writes no WebP (Safari) leaves it out and says so.
- **What `open` returns** also has `ready` (all pictures are on the card), `opened`, `motion`, `root`, `canvas`. The first `step(dt)` takes the clock away from the page for good: for tests only. One viewer at a time: opening another closes the last.
- **Keys** are caught before the page underneath hears them while the viewer is up. Escape first shuts the video panel, then the viewer (not when `shared`).
- **Which picture is where**: the comment at the top of `scene.js`.
- **Heat**: merely floating is drawn at about 30 pictures a second, movement at full rate, nothing in a hidden tab, nothing with reduced motion once it is still.
- **Now and then** the shut card turns once right round (first after 9 s, then every 17 s), so that the back is seen.
- **Sounds** are worked out as samples at 32 kHz (`sounds.js`, `pcm(id)`), not built from live nodes: the same numbers are played, put under the video and measured. `finish()` is the limiter (peak 0.7, played at 0.9). The birthday tune is its first and last lines only; six seconds hold no more.
- **The video** floats in, opens at 1.9 s, stays open and shuts again at the end, 8 to 10 s by the length of the sound. WebCodecs and our own muxer (`mux.js`): MP4 with H.264 and AAC, else WebM with VP9 and Opus. No WebCodecs for picture or sound: MediaRecorder, which takes as long as the clip. The Studio uses MediaRecorder throughout, so there was no frame-by-frame recorder to copy.
- `?mute` silences the speakers; the video keeps its sound track.
- **A closer look** (`zoom.js`; 2027-01-01) is laid on last, in the projection: the card, its light and the limits know nothing of it. While a finger is down the browser may not take the gesture over, so the stand-in's book lets touches through to the box behind it.
