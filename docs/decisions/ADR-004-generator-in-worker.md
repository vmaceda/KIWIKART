# ADR-004: Track generation in a Web Worker returning typed arrays

**Status:** accepted

**Decision:** `generateTrack` is pure and runs in a module worker. `TrackData` holds typed arrays that are
transferred. A memory cache and IndexedDB cache avoid regenerating known codes. If workers fail, the
client falls back to generating on the main thread.
