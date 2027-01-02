// The card without WebGL: the same card made of the page's own boxes, turned with CSS. It opens, shuts and turns; it does not float.
export function createFlat(host, card, calm) {
  const { w, h, fold } = card.size, book = document.createElement('div'), top = fold === 'top', none = fold === 'none', spots = {};
  book.className = 'cv-book ' + fold + (calm ? ' calm' : ''); const side = (leaf, id, cls) => { const d = document.createElement('div'); d.className = 'cv-side ' + cls; leaf.append(d); spots[id] = d; };
  const leaf = (cls) => { const d = document.createElement('div'); d.className = 'cv-leaf ' + cls; book.append(d); return d; };
  if (none) { const l = leaf('lid'); side(l, 'front', 'out'); side(l, 'back', 'in'); } else { side(leaf('base'), 'inR', 'out'); const l = leaf('lid'); side(l, 'front', 'out'); side(l, 'inL', 'in'); }
  host.append(book); let open = false;
  return {
    el: book, face(id, pic) { if (!spots[id]) return; const c = document.createElement('canvas'); c.width = pic.width; c.height = pic.height; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(pic, 0, 0); spots[id].replaceChildren(c); },
    layout(W, H, bottom, Z = null) { const wide = open && fold === 'side' ? 2 : 1, tall = open && top ? 2 : 1, k = Math.min(W * 0.92 / (w * wide), (H - bottom - 60) * 0.94 / (h * tall)), pw = w * k, ph = h * k; book.style.width = pw + 'px'; book.style.height = ph + 'px'; book.style.left = (W - pw) / 2 + (open && fold === 'side' ? pw / 2 : 0) + 'px'; book.style.top = 44 + (H - bottom - 60 - ph) / 2 + (open && top ? ph / 2 : 0) + 'px';
      const L = parseFloat(book.style.left), T = parseFloat(book.style.top); book.style.transformOrigin = `${W / 2 - L}px ${H / 2 - T}px`; book.style.transform = Z?.on ? `translate(${Z.x}px,${Z.y}px) scale(${Z.z})` : '';
      return { cx: L + pw / 2 - (wide > 1 ? pw / 2 : 0) - W / 2, cy: T + ph / 2 - (tall > 1 ? ph / 2 : 0) - H / 2, hw: pw * wide / 2, hh: ph * tall / 2 }; },
    set(v) { open = v; book.classList.toggle('open', v); }, remove() { book.remove(); },
  };
}
