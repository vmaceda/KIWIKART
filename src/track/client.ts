/**
 * Asks the worker for a track; caches by seed code in memory and IndexedDB. Falls back to generating on
 * the main thread if workers are unavailable.
 */
import { generateTrack } from './generator';
import type { TrackData } from './types';
import { TRACK } from '../config/track';

const memory = new Map<string, TrackData>();
let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (t: TrackData) => void; reject: (e: Error) => void }>();
export let lastGenMs = 0;

function getWorker(): Worker | null {
  if (worker) return worker;
  try {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.error) p.reject(new Error(e.data.error));
      else {
        lastGenMs = e.data.ms;
        p.resolve(e.data.track as TrackData);
      }
    };
    worker.onerror = () => {
      worker = null;
    };
  } catch {
    worker = null;
  }
  return worker;
}

const DB = 'kiwikart-tracks';
function idb(): Promise<IDBDatabase | null> {
  return new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('tracks');
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
    } catch {
      res(null);
    }
  });
}

async function idbGet(code: string): Promise<TrackData | null> {
  const db = await idb();
  if (!db) return null;
  return new Promise((res) => {
    const tx = db.transaction('tracks', 'readonly').objectStore('tracks').get(`${TRACK.version}:${code}`);
    tx.onsuccess = () => res((tx.result as TrackData) ?? null);
    tx.onerror = () => res(null);
  });
}

async function idbPut(code: string, t: TrackData): Promise<void> {
  const db = await idb();
  if (!db) return;
  db.transaction('tracks', 'readwrite').objectStore('tracks').put(t, `${TRACK.version}:${code}`);
}

export async function loadTrack(code: string): Promise<TrackData> {
  const hit = memory.get(code);
  if (hit) return hit;
  const stored = await idbGet(code).catch(() => null);
  if (stored) {
    memory.set(code, stored);
    return stored;
  }
  const w = getWorker();
  let track: TrackData;
  if (w) {
    track = await new Promise<TrackData>((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      w.postMessage({ id, code });
    }).catch(() => generateTrack(code).track);
  } else {
    const t0 = performance.now();
    track = generateTrack(code).track;
    lastGenMs = performance.now() - t0;
  }
  memory.set(code, track);
  idbPut(code, track).catch(() => undefined);
  return track;
}
