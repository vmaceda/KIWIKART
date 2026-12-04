/** Debug overlay: fps, frame time, draw calls, triangles, programs, seed. Toggle with F3 or the build label. */
import type * as THREE from 'three';

export class DebugOverlay {
  readonly el: HTMLDivElement;
  visible = false;
  private frames = 0;
  private acc = 0;
  private fps = 0;
  private worst = 0;
  seed = '';
  extra = '';

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'debug-overlay';
    this.el.style.display = 'none';
    parent.appendChild(this.el);
    window.addEventListener('keydown', (e) => {
      if (e.code === 'F3') {
        e.preventDefault();
        this.toggle();
      }
    });
  }

  toggle(): void {
    this.visible = !this.visible;
    this.el.style.display = this.visible ? '' : 'none';
  }

  update(dt: number, renderer: THREE.WebGLRenderer): void {
    this.frames++;
    this.acc += dt;
    this.worst = Math.max(this.worst, dt);
    if (this.acc >= 0.5) {
      this.fps = this.frames / this.acc;
      if (this.visible) {
        const i = renderer.info;
        this.el.textContent = `${this.fps.toFixed(0)} fps · worst ${(this.worst * 1000).toFixed(0)} ms · ${i.render.calls} draws · ${(i.render.triangles / 1000).toFixed(0)}k tris · ${i.programs?.length ?? 0} programs · ${this.seed} ${this.extra}`;
      }
      this.frames = 0;
      this.acc = 0;
      this.worst = 0;
    }
  }

  get currentFps(): number {
    return this.fps;
  }
}
