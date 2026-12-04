import { Rng } from '../src/core/rng';
import { blob } from '../src/track/generator/families/blob';
import { elongated } from '../src/track/generator/families/elongated';
import { figureEight } from '../src/track/generator/families/figureEight';
import { pieceWalk } from '../src/track/generator/families/pieceWalk';
import { templateCtrl } from '../src/track/generator/templates';
import { applyBanking, applyElevation, applyWidths, buildDraft, findCrossings, placeStart } from '../src/track/geometry';
import { detectCorners } from '../src/track/features';
import { validateDraft, minRadius } from '../src/track/validate';
const fams = { blob, elongated, figureEight, pieceWalk } as const;
for (const [name, fn] of Object.entries(fams)) {
  const reasons: Record<string, number> = {};
  let ok = 0;
  const N = 300;
  for (let i = 0; i < N; i++) {
    const rng = new Rng('diag' + i);
    const r = fn(rng);
    const bump = (k: string) => (reasons[k] = (reasons[k] ?? 0) + 1);
    if (!r) { bump('family'); continue; }
    const d = buildDraft(r.ctrl, 1200);
    if (minRadius(d) < 14) { bump('minR'); continue; }
    applyWidths(d, rng, [8.4, 9.4]);
    if (placeStart(d) < 120) { bump('start'); continue; }
    if (r.crossing) { const c = findCrossings(d); if (c.length !== 1) { bump('cross'); continue; } d.crossings = [{ upper: c[0].a, lower: c[0].b }]; }
    if (!applyElevation(d, rng, 7)) { bump('grade'); continue; }
    applyBanking(d);
    const v = validateDraft(d, detectCorners(d), { lengthMin: 1000, lengthMax: 1400, requireVariety: true });
    if (v.ok) ok++; else v.reasons.forEach(bump);
  }
  console.log(name, 'ok', ok, '/', N, reasons);
}
for (let t = 0; t < 3; t++) {
  const d = buildDraft(templateCtrl(t), 1200);
  applyWidths(d, new Rng('t'), [8.4, 9.4]);
  const st = placeStart(d);
  applyElevation(d, new Rng('t'), 7); applyBanking(d);
  const c = detectCorners(d);
  console.log('template', t, 'minR', minRadius(d).toFixed(1), 'start', st.toFixed(0), validateDraft(d, c, { lengthMin: 1000, lengthMax: 1400, requireVariety: true }).reasons);
}
