/**
 * Race HUD: position, lap, item box, kiwifruit, minimap, km/h speedo, wrong-way message, callouts,
 * STOP/GO lollipop countdown, intro card and captions.
 */
import type { TrackData } from '../../track/types';
import { ORDINALS, WRONG_WAY } from '../strings';
import { SIGNATURE_NAMES } from '../../track/features';
import { CHARACTERS, type CharacterId } from '../../characters/registry';

export interface HudKart {
  x: number;
  z: number;
  isPlayer: boolean;
  character: CharacterId;
}

export class Hud {
  readonly el: HTMLDivElement;
  private pos: HTMLElement;
  private lap: HTMLElement;
  private speed: HTMLElement;
  private kiwi: HTMLElement;
  private wrong: HTMLElement;
  private callout: HTMLElement;
  private caption: HTMLElement;
  private lolly: HTMLElement;
  private lollyFace: HTMLElement;
  private intro: HTMLElement;
  readonly itemBox: HTMLCanvasElement;
  private mini: HTMLCanvasElement;
  private miniCtx: CanvasRenderingContext2D;
  private miniPath: Path2D | null = null;
  private miniTf = { ox: 0, oz: 0, size: 1 };
  private calloutT = 0;
  private captionT = 0;
  private lollyT = 0;
  private timer: HTMLElement;
  private warn: HTMLElement;
  private speedLines: HTMLElement;
  private comboEl: HTMLElement;
  private comboMult: HTMLElement;
  private comboAct: HTMLElement;
  private comboBar: HTMLElement;
  private resetBtn: HTMLButtonElement;
  onReset: (() => void) | null = null;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'hud';
    this.el.innerHTML = `
      <div class="hud-speedlines"></div>
      <div class="hud-tl"><div class="hud-pos">8th</div><div class="hud-lap">Lap 1/3</div><div class="hud-timer">0:00.0</div></div>
      <div class="hud-tr"><canvas class="hud-item" width="96" height="96"></canvas><div class="hud-kiwi"><span class="kf"></span><b>0</b></div></div>
      <div class="hud-bl"><canvas class="hud-mini" width="200" height="200"></canvas></div>
      <div class="hud-br"><div class="hud-speed"><b>0</b><small>km/h</small></div></div>
      <div class="hud-combo"><div class="hud-combo-mult">x1</div><div class="hud-combo-act"></div><div class="hud-combo-track"><div class="hud-combo-bar"></div></div></div>
      <div class="hud-wrong">${WRONG_WAY}</div>
      <div class="hud-warn">!</div>
      <button class="hud-reset" type="button" aria-label="Reset kart to track">RESET (R)</button>
      <div class="hud-callout"></div>
      <div class="hud-caption"></div>
      <div class="lollipop"><div class="lolly-sign"><div class="lolly-face">STOP</div></div><div class="lolly-pole"></div></div>
      <div class="intro-card"></div>`;
    parent.appendChild(this.el);
    const q = (s: string) => this.el.querySelector(s) as HTMLElement;
    this.pos = q('.hud-pos');
    this.lap = q('.hud-lap');
    this.timer = q('.hud-timer');
    this.speed = q('.hud-speed b');
    this.kiwi = q('.hud-kiwi b');
    this.wrong = q('.hud-wrong');
    this.warn = q('.hud-warn');
    this.speedLines = q('.hud-speedlines');
    this.comboEl = q('.hud-combo');
    this.comboMult = q('.hud-combo-mult');
    this.comboAct = q('.hud-combo-act');
    this.comboBar = q('.hud-combo-bar');
    this.resetBtn = q('.hud-reset') as HTMLButtonElement;
    this.resetBtn.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      this.onReset?.();
    });
    this.callout = q('.hud-callout');
    this.caption = q('.hud-caption');
    this.lolly = q('.lollipop');
    this.lollyFace = q('.lolly-face');
    this.intro = q('.intro-card');
    this.itemBox = q('.hud-item') as HTMLCanvasElement;
    this.mini = q('.hud-mini') as HTMLCanvasElement;
    this.miniCtx = this.mini.getContext('2d')!;
  }

  show(on: boolean): void {
    this.el.style.display = on ? '' : 'none';
  }

  setTrack(t: TrackData): void {
    const mm = t.minimap;
    const m = (mm.length - 4) / 2;
    this.miniTf = { ox: mm[m * 2], oz: mm[m * 2 + 1], size: mm[m * 2 + 2] };
    const p = new Path2D();
    const W = this.mini.width;
    const pad = 14;
    for (let k = 0; k < m; k++) {
      const x = pad + mm[k * 2] * (W - pad * 2);
      const y = pad + mm[k * 2 + 1] * (W - pad * 2);
      if (k === 0) p.moveTo(x, y);
      else p.lineTo(x, y);
    }
    p.closePath();
    this.miniPath = p;
  }

  private toMini(x: number, z: number): [number, number] {
    const W = this.mini.width;
    const pad = 14;
    return [
      pad + ((x - this.miniTf.ox) / this.miniTf.size) * (W - pad * 2),
      pad + ((z - this.miniTf.oz) / this.miniTf.size) * (W - pad * 2),
    ];
  }

  drawMinimap(karts: HudKart[], startX: number, startZ: number): void {
    const c = this.miniCtx;
    const W = this.mini.width;
    c.clearRect(0, 0, W, W);
    if (!this.miniPath) return;
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(30,30,40,0.55)';
    c.lineWidth = 12;
    c.stroke(this.miniPath);
    c.strokeStyle = '#f4f1e6';
    c.lineWidth = 6;
    c.stroke(this.miniPath);
    const [sx, sy] = this.toMini(startX, startZ);
    c.fillStyle = '#222';
    c.fillRect(sx - 5, sy - 5, 10, 10);
    for (const k of karts.slice().sort((a) => (a.isPlayer ? 1 : -1))) {
      const [x, y] = this.toMini(k.x, k.z);
      c.beginPath();
      c.arc(x, y, k.isPlayer ? 8 : 6, 0, Math.PI * 2);
      c.fillStyle = CHARACTERS[k.character].colour;
      c.fill();
      c.lineWidth = k.isPlayer ? 3 : 2;
      c.strokeStyle = k.isPlayer ? '#ffd23f' : '#ffffff';
      c.stroke();
    }
  }

  update(
    dt: number,
    s: {
      place: number;
      lap: number;
      laps: number;
      kmh: number;
      kiwifruit: number;
      wrongWay: boolean;
      time: number;
      warning: boolean;
      boost?: boolean;
      combo?: { count: number; multiplier: number; fever: boolean; timerFraction: number; action: string };
    },
  ): void {
    this.pos.textContent = ORDINALS[s.place] ?? `${s.place}th`;
    this.pos.dataset.place = String(s.place);
    this.lap.textContent = `Lap ${Math.min(s.lap, s.laps)}/${s.laps}`;
    this.speed.textContent = String(Math.round(Math.abs(s.kmh)));
    this.kiwi.textContent = String(s.kiwifruit);
    this.wrong.classList.toggle('on', s.wrongWay);
    this.warn.classList.toggle('on', s.warning);
    this.speedLines.classList.toggle('on', !!s.boost);
    const c = s.combo;
    if (c && c.count > 0) {
      this.comboEl.classList.add('on');
      this.comboEl.classList.toggle('fever', c.fever);
      this.comboMult.textContent = c.fever ? `FEVER! x${c.multiplier}` : `x${c.multiplier} COMBO (${c.count})`;
      this.comboAct.textContent = c.action;
      this.comboBar.style.width = `${Math.round(c.timerFraction * 100)}%`;
    } else {
      this.comboEl.classList.remove('on', 'fever');
    }
    const t = Math.max(0, s.time);
    this.timer.textContent = `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
    if (this.calloutT > 0) {
      this.calloutT -= dt;
      if (this.calloutT <= 0) this.callout.classList.remove('on');
    }
    if (this.captionT > 0) {
      this.captionT -= dt;
      if (this.captionT <= 0) this.caption.classList.remove('on');
    }
    if (this.lollyT > 0) {
      this.lollyT -= dt;
      if (this.lollyT <= 0) this.lolly.classList.remove('on');
    }
  }

  say(text: string, seconds = 1.4): void {
    this.callout.textContent = text;
    this.callout.classList.remove('on');
    void this.callout.offsetWidth;
    this.callout.classList.add('on');
    this.calloutT = seconds;
  }

  /** Captions for important audio cues (accessibility). */
  captionText(text: string, seconds = 2): void {
    if (!this.captionsOn) return;
    this.caption.textContent = text;
    this.caption.classList.add('on');
    this.captionT = seconds;
  }
  captionsOn = true;

  /** STOP/GO lollipop: 'STOP', '3', '2', '1', 'GO'. */
  lollipop(face: string): void {
    this.lolly.classList.add('on');
    this.lollyFace.textContent = face;
    this.lollyFace.className = `lolly-face ${face === 'GO' ? 'go' : face === 'STOP' ? 'stop' : 'num'}`;
    const sign = this.lolly.querySelector('.lolly-sign') as HTMLElement;
    sign.classList.remove('flip');
    void sign.offsetWidth;
    sign.classList.add('flip');
    this.lollyT = face === 'GO' ? 1.0 : 10;
  }

  setStuck(on: boolean): void {
    this.resetBtn.classList.toggle('on', on);
  }

  showIntro(t: TrackData | null): void {
    if (!t) {
      this.intro.classList.remove('on');
      return;
    }
    const [biome, rest] = t.meta.name.split(': ');
    this.intro.innerHTML = `<small>${biome}</small><h2>${rest ?? t.meta.name}</h2>
      <div class="ic-row"><span>${(t.length / 1000).toFixed(2)} km</span><span>Signature: <b>${SIGNATURE_NAMES[t.meta.signature]}</b></span><span>${'★'.repeat(t.meta.difficulty)}</span></div>
      <div class="ic-code">Seed code <b>${t.seedCode}</b></div>`;
    this.intro.classList.add('on');
  }
}
