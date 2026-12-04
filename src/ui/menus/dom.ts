/** Small DOM helpers for menus. Buttons fire on pointerup (iOS can drop synthetic clicks) and Enter. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else el.setAttribute(k, v);
  }
  for (const c of children) el.append(c);
  return el;
}

export function onTap(el: HTMLElement, fn: () => void): void {
  let down = false;
  el.addEventListener('pointerdown', () => (down = true));
  el.addEventListener('pointerleave', () => (down = false));
  el.addEventListener('pointerup', (e) => {
    if (!down) return;
    down = false;
    e.preventDefault();
    fn();
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  });
}

export function button(label: string, fn: () => void, cls = ''): HTMLButtonElement {
  const b = h('button', { class: `btn ${cls}`.trim(), type: 'button' }, label);
  onTap(b, fn);
  return b;
}

/** Segmented choice control. */
export function choice<T extends string>(
  options: { value: T; label: string; disabled?: boolean; title?: string }[],
  value: T,
  onChange: (v: T) => void,
): HTMLDivElement {
  const wrap = h('div', { class: 'choice', role: 'radiogroup' });
  const render = (v: T) => {
    for (const b of wrap.querySelectorAll('button')) b.classList.toggle('on', b.dataset.value === v);
  };
  for (const o of options) {
    const b = h(
      'button',
      { class: 'btn small', type: 'button', 'data-value': o.value, role: 'radio' },
      o.label,
    );
    if (o.title) b.title = o.title;
    if (o.disabled) b.disabled = true;
    onTap(b, () => {
      if (o.disabled) return;
      render(o.value);
      onChange(o.value);
    });
    wrap.append(b);
  }
  render(value);
  return wrap;
}
