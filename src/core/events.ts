/** Tiny typed event bus. */
export class Emitter<Events extends Record<string, unknown>> {
  private handlers: { [K in keyof Events]?: Array<(e: Events[K]) => void> } = {};

  on<K extends keyof Events>(type: K, fn: (e: Events[K]) => void): () => void {
    (this.handlers[type] ??= []).push(fn);
    return () => this.off(type, fn);
  }

  off<K extends keyof Events>(type: K, fn: (e: Events[K]) => void): void {
    const list = this.handlers[type];
    if (list) this.handlers[type] = list.filter((h) => h !== fn);
  }

  emit<K extends keyof Events>(type: K, e: Events[K]): void {
    const list = this.handlers[type];
    if (list) for (const h of list.slice()) h(e);
  }

  clear(): void {
    this.handlers = {};
  }
}
