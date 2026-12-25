// Edits of tool and brush, with the preset rules in one place:
//   a diet or an animal labels the brush; changing the tool or the consistency by hand drops an animal,
//   mixing your own colour drops a diet.
export function createBrushState(app) {
  const { store, catalog } = app;
  const { TOOLS, DIETS, ANIMALS } = catalog;
  const b = () => store.state.brush;
  const isAnimal = () => String(b().preset || '').startsWith('animal:');
  const dropAnimal = () => { if (isAnimal()) store.set('brush.preset', null); };
  const PLAIN = { colorMode: 'solid', glow: false, sparkle: false, steam: false, corn: 0 };

  return {
    tool: () => TOOLS[store.state.tool] || TOOLS.spray,
    pickTool(id) {
      if (!TOOLS[id]) return;
      if (id !== store.state.tool) dropAnimal();
      store.set('tool', id);
    },
    pickConsistency(n) {
      n = Math.max(1, Math.min(7, Math.round(n)));
      if (n !== b().consistency) dropAnimal();
      store.set('brush.consistency', n);
    },
    pickDiet(id) {
      const d = DIETS.find((x) => x.id === id);
      if (!d) return null;
      const own = {};
      for (const k of ['color', 'color2', 'colorMode', 'corn', 'glow', 'sparkle', 'steam']) if (d[k] !== undefined) own[k] = Array.isArray(d[k]) ? d[k].slice() : d[k];
      store.patch('brush', { ...PLAIN, ...own, preset: 'diet:' + id });
      return d;
    },
    pickAnimal(id) {
      const a = ANIMALS.find((x) => x.id === id);
      if (!a) return null;
      store.set('tool', a.tool);
      const own = { ...a.brush };
      for (const k of ['color', 'color2']) if (own[k]) own[k] = own[k].slice();
      store.patch('brush', { ...own, preset: 'animal:' + id });
      return a;
    },
    /** which: 'color' | 'color2' */
    setColor(which, rgb) {
      const p = { [which]: rgb };
      if (!isAnimal()) p.preset = null;
      store.patch('brush', p);
    },
    set(key, v) { store.set('brush.' + key, v); },
    animal() { return isAnimal() ? ANIMALS.find((a) => 'animal:' + a.id === b().preset) : null; },
    diet() { return DIETS.find((d) => 'diet:' + d.id === b().preset) || null; },
  };
}
