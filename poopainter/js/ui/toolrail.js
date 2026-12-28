// The tool rail: pads of clay on a slab, one colour of pad per group. The slab stays put; the row inside it scrolls.
import { h } from './dom.js';
import { icon } from './icons.js';

export function createToolRail(ui) {
  const { app, brush } = ui, { TOOLS, TOOL_GROUPS } = app.catalog;
  const btns = {};
  const el = h('nav', { class: 'pp-railin pp-scroll', 'aria-label': 'Tools' }, TOOL_GROUPS.map((g) => h('div', { class: 'pp-group g-' + g.id, role: 'group', 'aria-label': g.name },
    h('span', { class: 'pp-glabel', 'aria-hidden': 'true' }, g.name),
    g.tools.map((id) => {
      const t = TOOLS[id];
      return (btns[id] = h('button', {
        type: 'button', class: 'pf-btn pp-tile', 'aria-label': `${t.name}. ${t.blurb}`, 'data-tip': t.name, 'data-blurb': t.blurb, 'data-key': t.key, html: icon(id),
        onclick: (e) => pick(id, e),
      }));
    }))));
  ui.root.append(h('div', { class: 'pf-slab pp-rail' }, el));

  function pick(id, e) {
    const same = app.store.state.tool === id;
    ui.sfx('click', { pitch: 0.8 + Object.keys(btns).indexOf(id) * 0.03 });
    // poking the tool you already hold opens its settings
    if (same) { if (!ui.panel.open) ui.panel.setOpen(true); return; }
    brush.pickTool(id);
    if (e && e.pointerType === 'touch') ui.tips.show(btns[id], 1500);
  }
  function refresh() {
    const now = app.store.state.tool;
    for (const id of Object.keys(btns)) {
      const on = id === now;
      if (on && btns[id].getAttribute('aria-pressed') !== 'true') reveal(btns[id]);
      btns[id].setAttribute('aria-pressed', on);
    }
  }
  function reveal(t) { // scroll the rail only, never the page
    const r = t.getBoundingClientRect(), p = el.getBoundingClientRect();
    if (r.left < p.left + 30 || r.right > p.right - 30) el.scrollLeft += r.left + r.width / 2 - p.left - p.width / 2;
    if (r.top < p.top || r.bottom > p.bottom) el.scrollTop += r.top + r.height / 2 - p.top - p.height / 2;
  }
  // a plain mouse wheel should move the sideways rail too
  el.addEventListener('wheel', (e) => { if (el.scrollWidth > el.clientWidth + 2 && Math.abs(e.deltaY) > Math.abs(e.deltaX)) el.scrollLeft += e.deltaY; }, { passive: true });
  app.store.on('tool', refresh);
  refresh();
  return { el, refresh: () => { const t = btns[app.store.state.tool]; if (t) reveal(t); } };
}
