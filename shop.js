// Filter definitions. Order = display order. "dependsOn" makes a group narrow by another.
const GROUPS = [
  { key: 'h', label: 'Herkunft', tree: true }, // Land > Region
  { key: 'a', label: 'Weinart', map: { 'Weißwein': 'Weiß', 'Rotwein': 'Rot', 'Rosé': 'Rosé', 'Schaumwein': 'Schaumwein' } },
  { key: 'g', label: 'Geschmack', order: ['Trocken', 'Halbtrocken', 'Süß', 'Brut Nature', 'Extra Brut', 'Brut'] },
  { key: 's', label: 'Rebsorte' },
  { key: 'v', label: 'Winzer' },
];

const state = { h: new Set(), l: new Set(), r: new Set(), a: new Set(), g: new Set(), s: new Set(), v: new Set(), sort: 'new' };
const valuesOf = (w, key) => (Array.isArray(w[key]) ? w[key] : [w[key]]).filter(Boolean);
const matchHerkunft = w => (state.l.size === 0 && state.r.size === 0) || state.l.has(w.l) || state.r.has(w.r);
const matches = (w, skip) => GROUPS.every(({ key }) => {
  if (key === skip) return true;
  if (key === 'h') return matchHerkunft(w);
  return state[key].size === 0 || valuesOf(w, key).some(v => state[key].has(v));
});
const openCountries = new Set();
// Filter groups start collapsed; remember which ones the visitor opened across re-renders.
const openGroups = new Set();
function keepOpen(det, key) {
  det.open = openGroups.has(key);
  det.addEventListener('toggle', () => det.open ? openGroups.add(key) : openGroups.delete(key));
}

function renderFilters() {
  const box = document.getElementById('filter-groups');
  box.innerHTML = '';
  for (const g of GROUPS) {
    if (g.tree) { box.appendChild(renderTree(g)); continue; }
    // counts are computed with every OTHER active filter applied -> only relevant values show
    const counts = {};
    WINES.filter(w => matches(w, g.key)).forEach(w => valuesOf(w, g.key).forEach(v => counts[v] = (counts[v] || 0) + 1));
    let vals = Object.keys(counts);
    state[g.key].forEach(v => { if (!vals.includes(v)) vals.push(v); });
    if (!vals.length) continue;
    vals.sort((a, b) => g.order ? g.order.indexOf(a) - g.order.indexOf(b) : a.localeCompare(b, 'de'));
    const det = document.createElement('details');
    det.className = 'fgroup';
    keepOpen(det, g.key);
    det.innerHTML = `<summary>${g.label}</summary>`;
    const ul = document.createElement('ul');
    for (const v of vals) {
      const id = `f-${g.key}-${v}`.replace(/\W+/g, '-');
      const li = document.createElement('li');
      li.innerHTML = `<label for="${id}"><input type="checkbox" id="${id}" ${state[g.key].has(v) ? 'checked' : ''}>
        <span>${g.map?.[v] || v}</span><span class="cnt">${counts[v] || 0}</span></label>`;
      li.querySelector('input').addEventListener('change', e => {
        e.target.checked ? state[g.key].add(v) : state[g.key].delete(v);
        if (g.key === 'l') state.r.clear(); // a new country resets regions
        update();
      });
      ul.appendChild(li);
    }
    det.appendChild(ul);
    box.appendChild(det);
  }
}


// Crops the empty margin (white or transparent) around each bottle photo,
// so that every bottle can be shown at exactly the same height.
const trimmed = new Map();
function trimImage(img) {
  const src = img.dataset.src;
  if (trimmed.has(src)) { img.src = trimmed.get(src); return; }
  const im = new Image();
  im.crossOrigin = 'anonymous';
  im.onload = () => {
    try {
      const c = document.createElement('canvas');
      c.width = im.naturalWidth; c.height = im.naturalHeight;
      const ctx = c.getContext('2d');
      ctx.drawImage(im, 0, 0);
      const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
      let top = height, left = width, right = 0, bottom = 0;
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const empty = data[i + 3] < 20 || (data[i] > 240 && data[i + 1] > 240 && data[i + 2] > 240);
        if (!empty) { if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y; }
      }
      if (right <= left || bottom <= top) { img.src = src; return; }
      const out = document.createElement('canvas');
      out.width = right - left + 1; out.height = bottom - top + 1;
      out.getContext('2d').drawImage(c, left, top, out.width, out.height, 0, 0, out.width, out.height);
      const url = out.toDataURL('image/png');
      trimmed.set(src, url);
      img.src = url;
    } catch (e) { img.src = src; } // CORS blocked -> show original
  };
  im.onerror = () => { img.src = src; };
  im.src = src;
}

function renderTree(g) {
  const pool = WINES.filter(w => matches(w, 'h'));
  const tree = {};
  pool.forEach(w => { if (!w.l) return; (tree[w.l] ??= { n: 0, regions: {} }).n++; if (w.r) tree[w.l].regions[w.r] = (tree[w.l].regions[w.r] || 0) + 1; });
  const det = document.createElement('details');
  det.className = 'fgroup'; keepOpen(det, g.key);
  det.innerHTML = `<summary>${g.label}</summary>`;
  const ul = document.createElement('ul');
  ul.className = 'tree';
  for (const land of Object.keys(tree).sort((a, b) => a.localeCompare(b, 'de'))) {
    const { n, regions } = tree[land];
    const regs = Object.keys(regions).sort((a, b) => a.localeCompare(b, 'de'));
    const isOpen = openCountries.has(land) || state.l.has(land) || regs.some(r => state.r.has(r));
    const li = document.createElement('li');
    const id = 'f-l-' + land.replace(/\W+/g, '-');
    li.innerHTML = `<div class="tree-row">
        <label for="${id}"><input type="checkbox" id="${id}" ${state.l.has(land) ? 'checked' : ''}><span>${land}</span><span class="cnt">${n}</span></label>
        ${regs.length ? `<button type="button" class="tree-toggle" aria-expanded="${isOpen}" aria-label="Regionen von ${land} anzeigen">${isOpen ? '–' : '+'}</button>` : ''}
      </div>`;
    li.querySelector('input').addEventListener('change', e => {
      if (e.target.checked) { state.l.add(land); regs.forEach(r => state.r.delete(r)); openCountries.add(land); }
      else state.l.delete(land);
      update();
    });
    li.querySelector('.tree-toggle')?.addEventListener('click', () => {
      openCountries.has(land) ? openCountries.delete(land) : openCountries.add(land);
      renderFilters();
    });
    if (regs.length && isOpen) {
      const sub = document.createElement('ul');
      sub.className = 'tree-sub';
      for (const r of regs) {
        const rid = 'f-r-' + r.replace(/\W+/g, '-');
        const rli = document.createElement('li');
        rli.innerHTML = `<label for="${rid}"><input type="checkbox" id="${rid}" ${state.r.has(r) ? 'checked' : ''}><span>${r}</span><span class="cnt">${regions[r]}</span></label>`;
        rli.querySelector('input').addEventListener('change', e => {
          if (e.target.checked) { state.r.add(r); state.l.delete(land); } // a region narrows the whole country
          else state.r.delete(r);
          update();
        });
        sub.appendChild(rli);
      }
      li.appendChild(sub);
    }
    ul.appendChild(li);
  }
  det.appendChild(ul);
  return det;
}

function renderGrid() {
  let list = WINES.filter(w => matches(w));
  if (state.sort === 'asc') list = [...list].sort((a, b) => a.p - b.p);
  if (state.sort === 'desc') list = [...list].sort((a, b) => b.p - a.p);
  const fmt = n => Number(n).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  document.getElementById('grid').innerHTML = list.map(w => `
    <article class="wine">
      <a href="#" class="wine-img"><img data-src="${w.i}" alt="${w.t.replace(/"/g, '&quot;')}" loading="lazy"></a>
      <h3><a href="#">${w.y ? `<span class="year">${w.y}</span> ` : ''}${w.n}</a></h3>
      <p class="winzer-name">${w.v}</p>
      <div class="card-foot"><span class="price">${fmt(w.p)}</span><button class="cart-btn" type="button" aria-label="${w.t.replace(/"/g, '&quot;')} in den Warenkorb"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 016 0v2"/></svg></button></div>
    </article>`).join('');
  document.querySelectorAll('.wine-img img').forEach(trimImage);
  document.getElementById('count').textContent = `${list.length} ${list.length === 1 ? 'Wein' : 'Weine'}`;
  document.getElementById('empty').hidden = list.length > 0;
}

function renderChips() {
  const chips = document.getElementById('chips');
  chips.innerHTML = '';
  const extra = [...state.l].map(v => ['l', v]).concat([...state.r].map(v => ['r', v]));
  for (const [k, v] of extra) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip';
    b.innerHTML = `${v} <span aria-hidden="true">×</span>`;
    b.setAttribute('aria-label', `Filter ${v} entfernen`);
    b.onclick = () => { state[k].delete(v); update(); };
    chips.appendChild(b);
  }
  for (const g of GROUPS) for (const v of state[g.key]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.innerHTML = `${g.map?.[v] || v} <span aria-hidden="true">×</span>`;
    b.setAttribute('aria-label', `Filter ${v} entfernen`);
    b.onclick = () => { state[g.key].delete(v); update(); };
    chips.appendChild(b);
  }
}

function update() { renderFilters(); renderChips(); renderGrid(); }

if (document.getElementById('grid')) {
document.getElementById('sort').addEventListener('change', e => { state.sort = e.target.value; renderGrid(); });
document.getElementById('reset').addEventListener('click', () => { GROUPS.forEach(g => state[g.key].clear()); state.l.clear(); state.r.clear(); update(); });
const tog = document.querySelector('.filter-toggle');
tog.addEventListener('click', () => {
  const open = document.getElementById('filters').classList.toggle('open');
  tog.setAttribute('aria-expanded', open);
});
update();
}

// Startseite: "Neu im Shop" – große, stehende Flaschen zum seitlichen Scrollen
const neuStage = document.getElementById('neu-stage');
if (neuStage) {
  const fmtE = n => Number(n).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  const picks = ['Black Print', 'Lagrein Rosso', 'Barolo DOCG "Parej"', 'Riesling trocken Terra Montosa',
    'Brut Rosé', 'Glarea Chardonnay', 'Fabelhaft Tinto', 'OBAC Negre', 'Grauer Burgunder trocken "Vom Löss"', 'Châteauneuf-du-Pape Rouge „Le Miocène“'];
  neuStage.innerHTML = picks.map(n => WINES.find(w => w.n === n)).filter(Boolean).map(w => `
    <figure class="neu-item">
      <a href="weine.html" class="neu-bottle"><img data-src="${w.i}" alt="${w.t.replace(/"/g, '&quot;')}"></a>
      <figcaption><p class="neu-name">${w.y ? w.y + ' ' : ''}${w.n}</p><p class="neu-price">${fmtE(w.p)}</p></figcaption>
    </figure>`).join('');
  neuStage.querySelectorAll('img').forEach(trimImage);
}
// Pfeile für alle seitlichen Reihen (Neu im Shop, Delikatessen)
document.querySelectorAll('.scroll-btn').forEach(btn => btn.addEventListener('click', () => {
  const row = document.getElementById(btn.dataset.target);
  if (row) row.scrollBy({ left: Number(btn.dataset.dir) * row.clientWidth, behavior: 'smooth' });
}));
