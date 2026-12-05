// Texture worker: runs the TEX generators in raw mode and transfers the pixel arrays back.
// Built separately by tools/build.mjs and inlined as the __TEXWORKER__ string.
import { TEX, setRawMode } from './textures.js';
setRawMode(true);
self.onmessage = (e) => {
  try {
    const d = TEX[e.data]();
    self.postMessage(d, [d.alb.buffer, d.nrm.buffer, d.orm.buffer]);
  } catch (err) { self.postMessage({ error: String(err && err.message || err) }); }
};
