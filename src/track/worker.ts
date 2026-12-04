/// <reference lib="webworker" />
/** Track generation worker: seed code in, TrackData out (typed arrays transferred, not copied). */
import { generateTrack, transferables } from './generator';

self.onmessage = (e: MessageEvent<{ id: number; code: string }>) => {
  const { id, code } = e.data;
  try {
    const t0 = performance.now();
    const { track, stats } = generateTrack(code);
    const ms = performance.now() - t0;
    (self as unknown as Worker).postMessage({ id, track, stats, ms }, transferables(track));
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: String(err) });
  }
};
