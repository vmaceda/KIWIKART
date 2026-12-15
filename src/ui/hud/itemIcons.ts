/** Item icons drawn in code on a 2D canvas (no image assets). */
import type { ItemId } from '../../config/items';

type Ctx = CanvasRenderingContext2D;

function circle(c: Ctx, x: number, y: number, r: number, fill: string, stroke = '#2a2238', lw = 3): void {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  if (lw) {
    c.lineWidth = lw;
    c.strokeStyle = stroke;
    c.stroke();
  }
}

function flatWhite(c: Ctx): void {
  // Cup and saucer seen from the side, with a heart of foam.
  c.fillStyle = '#f4f1e6';
  c.strokeStyle = '#2a2238';
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(48, 74, 30, 7, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(24, 40);
  c.lineTo(72, 40);
  c.quadraticCurveTo(70, 70, 48, 70);
  c.quadraticCurveTo(26, 70, 24, 40);
  c.closePath();
  c.fill();
  c.stroke();
  c.beginPath();
  c.arc(76, 50, 8, -Math.PI / 2, Math.PI / 2);
  c.stroke();
  c.fillStyle = '#b07a4f';
  c.beginPath();
  c.ellipse(48, 41, 22, 5, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#ffffff';
  c.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(38 + i * 10, 30);
    c.quadraticCurveTo(34 + i * 10, 22, 40 + i * 10, 14);
    c.stroke();
  }
}

function pav(c: Ctx): void {
  c.fillStyle = '#fff6e6';
  c.strokeStyle = '#2a2238';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(16, 66);
  c.quadraticCurveTo(20, 34, 48, 32);
  c.quadraticCurveTo(76, 34, 80, 66);
  c.closePath();
  c.fill();
  c.stroke();
  for (const [x, y, col] of [
    [34, 36, '#e2384f'],
    [48, 31, '#6bbf59'],
    [62, 36, '#e2384f'],
    [42, 28, '#f2c14e'],
    [56, 28, '#6bbf59'],
  ] as const)
    circle(c, x, y, 6, col, '#2a2238', 2);
}

function gumboot(c: Ctx): void {
  c.fillStyle = '#1d1d1d';
  c.strokeStyle = '#f4f1e6';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(34, 16);
  c.lineTo(58, 16);
  c.lineTo(58, 60);
  c.lineTo(80, 64);
  c.quadraticCurveTo(84, 78, 74, 80);
  c.lineTo(30, 80);
  c.quadraticCurveTo(26, 70, 32, 60);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = '#d64532';
  c.fillRect(33, 16, 26, 8);
}

function kereru(c: Ctx): void {
  c.strokeStyle = '#2a2238';
  c.lineWidth = 3;
  c.fillStyle = '#4b7d5c';
  c.beginPath();
  c.ellipse(30, 42, 22, 9, -0.5, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.beginPath();
  c.ellipse(66, 42, 22, 9, 0.5, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.fillStyle = '#3f7f52';
  c.beginPath();
  c.ellipse(48, 52, 14, 22, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.fillStyle = '#f2f2f2';
  c.beginPath();
  c.ellipse(48, 60, 9, 14, 0, 0, Math.PI * 2);
  c.fill();
  circle(c, 48, 30, 9, '#3f7f52');
  c.fillStyle = '#d2442e';
  c.beginPath();
  c.moveTo(44, 26);
  c.lineTo(48, 16);
  c.lineTo(52, 26);
  c.fill();
}

function no8Wire(c: Ctx): void {
  c.strokeStyle = '#8a949b';
  c.lineWidth = 6;
  c.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * Math.PI * 5;
    const r = 10 + i * 0.45;
    const x = 48 + Math.cos(a) * r;
    const y = 50 + Math.sin(a) * r * 0.8;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  c.fillStyle = '#2a2238';
  c.font = '700 26px Fredoka, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('8', 48, 51);
}

function tripleShot(c: Ctx): void {
  c.save();
  c.translate(-16, 6);
  c.scale(0.6, 0.6);
  flatWhite(c);
  c.restore();
  c.save();
  c.translate(22, 6);
  c.scale(0.6, 0.6);
  flatWhite(c);
  c.restore();
  c.save();
  c.translate(18, 22);
  c.scale(0.6, 0.6);
  flatWhite(c);
  c.restore();
}

function tripleGumboots(c: Ctx): void {
  c.save();
  c.translate(-12, 8);
  c.scale(0.62, 0.62);
  gumboot(c);
  c.restore();
  c.save();
  c.translate(26, 8);
  c.scale(0.62, 0.62);
  gumboot(c);
  c.restore();
  c.save();
  c.translate(18, 24);
  c.scale(0.62, 0.62);
  gumboot(c);
  c.restore();
}

function jandal(c: Ctx): void {
  c.fillStyle = '#0288d1';
  c.strokeStyle = '#2a2238';
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(48, 48, 16, 30, -0.3, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.strokeStyle = '#ffd54f';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(36, 46);
  c.lineTo(46, 30);
  c.lineTo(58, 44);
  c.stroke();
}

function hokeyPokey(c: Ctx): void {
  circle(c, 48, 48, 26, '#ffb300');
  circle(c, 42, 42, 8, '#ffe082');
  circle(c, 58, 56, 6, '#ffe082');
  c.fillStyle = '#ffffff';
  c.font = '700 24px Fredoka, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('★', 48, 49);
}

function sheepStampede(c: Ctx): void {
  circle(c, 34, 52, 16, '#f5f5f0');
  circle(c, 58, 46, 18, '#f5f5f0');
  circle(c, 68, 44, 9, '#2a2238');
  circle(c, 42, 50, 8, '#2a2238');
}

function roadworks(c: Ctx): void {
  c.fillStyle = '#ff6f00';
  c.strokeStyle = '#2a2238';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(48, 16);
  c.lineTo(68, 76);
  c.lineTo(28, 76);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = '#ffffff';
  c.fillRect(37, 46, 22, 10);
}

function dodgyBin(c: Ctx): void {
  c.fillStyle = '#7b1fa2';
  c.strokeStyle = '#2a2238';
  c.lineWidth = 3;
  c.fillRect(24, 34, 48, 40);
  c.strokeRect(24, 34, 48, 40);
  c.fillStyle = '#e0e0e0';
  c.fillRect(20, 24, 56, 12);
  c.strokeRect(20, 24, 56, 12);
  c.fillStyle = '#ff5252';
  c.font = '700 22px Fredoka, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('!', 48, 54);
}

const simpleBadge = (bg: string, label: string) => (c: Ctx) => {
  circle(c, 48, 48, 30, bg);
  c.fillStyle = '#ffffff';
  c.font = '700 22px Fredoka, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(label, 48, 50);
};

const DRAW: Partial<Record<ItemId, (c: Ctx) => void>> = {
  flatWhite,
  pavSplat: pav,
  gumboot,
  kereru,
  no8Wire,
  tripleShot,
  tripleGumboots,
  jandal,
  hokeyPokey,
  sheepStampede,
  roadworks,
  dodgyBin,
  bungy: simpleBadge('#ff7043', 'BNG'),
  jetBoat: simpleBadge('#0288d1', 'JET'),
  keaRaid: simpleBadge('#558b2f', 'KEA'),
  polarBlast: simpleBadge('#29b6f6', 'ICE'),
  mudBomb: simpleBadge('#6d4c41', 'MUD'),
  sandflies: simpleBadge('#455a64', 'FLY'),
  southernCross: simpleBadge('#fbc02d', '★'),
  megaBubble: (c: Ctx) => {
    circle(c, 48, 48, 30, '#7dd3fc', '#0284c7', 4);
    circle(c, 48, 48, 19, 'rgba(255,255,255,0.28)', '#a3e635', 3);
    circle(c, 36, 36, 6, '#ffffff', '#ffffff', 0);
  },
  mirrorBounce: simpleBadge('#ec4899', '⇄'),
  kiwiMagnet: simpleBadge('#eab308', 'MAG'),
  cyclone: simpleBadge('#0ea5e9', 'CYC'),
  warpSwap: simpleBadge('#8b5cf6', 'WRP'),
};

/** Draw the item box. id null draws the empty frame. */
export function drawItemBox(
  canvas: HTMLCanvasElement,
  id: ItemId | null,
  opts: { trailing?: boolean; flash?: number; count?: number } = {},
): void {
  const c = canvas.getContext('2d')!;
  const W = canvas.width;
  c.clearRect(0, 0, W, W);
  c.save();
  c.scale(W / 96, W / 96);
  c.fillStyle = 'rgba(255,255,255,0.88)';
  c.strokeStyle = opts.trailing ? '#ffd23f' : '#2a2238';
  c.lineWidth = opts.trailing ? 6 : 4;
  c.beginPath();
  c.roundRect(4, 4, 88, 88, 18);
  c.fill();
  c.stroke();
  if (id) {
    const d = DRAW[id];
    if (d) d(c);
    if (opts.count && opts.count > 1) {
      c.fillStyle = '#ff3b3b';
      c.beginPath();
      c.arc(76, 76, 13, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#ffffff';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = '#ffffff';
      c.font = 'bold 14px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`${opts.count}`, 76, 77);
    }
  }
  if (opts.flash && opts.flash > 0) {
    c.fillStyle = `rgba(255,255,255,${Math.min(0.8, opts.flash)})`;
    c.beginPath();
    c.roundRect(4, 4, 88, 88, 18);
    c.fill();
  }
  c.restore();
}
