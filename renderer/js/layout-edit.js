// "Customise the layout" (Settings → Layout & sidebar): drag any block of a page anywhere, resize it from any edge or corner,
// remove it, or bring in a block from another page with "+ Add". What a block is called and how small it may get is in widgets.js.
//
// The pages keep drawing themselves as always. Afterwards their blocks are put on a 24-column grid: each block has a column
// (x), a width (w) and maybe a height (h, px), and moves up until it touches the block above it. Saved in settings.uiLayout:
//   { nav: [sidebar order], pages: { <view>: [{ k, x, w, h? }, ...] }, off: { <view>: [k, ...] } }
// k is a widget key; "@stats/panel:top games" is a block that belongs to another page. off is what a page no longer shows:
// removed by you, or moved elsewhere. Nothing is ever deleted: the block's own page still knows how to draw it.
const LAY_COLS = 24, LAY_ROW = 2, LAY_GAP = 14, LAY_SNAP = 20;
const LAY_BOXES = '.panel-grid, .stat-grid, .home-feed, .gx'; // containers whose children are blocks of their own
const LAY_HEADS = 'h2, h3, .section-head, .b-h'; // a loose heading takes everything up to the next one along

let layEditing = false;
let layBlocks = []; // the page's blocks now, in order: { k, el, info, label, x, w, mh (chosen height), h, y, cx, cw (x and w as they fit now) }
let layDrag = null; // { k, edges: '' to move or some of 'lrtb', dx, dy, px, py, bottom }
let layScroll = 0;
let layOffEls = new Map(); // key -> element of this page's blocks that are not shown (pictures for the "+ Add" window)

const layOn = () => !!prefs.settings.customUi;
const layPage = () => view in PAGE_NAMES && !query.trim();
const layCfg = () => prefs.settings.uiLayout || {};
const layList = (page) => ((layCfg().pages || {})[page] || []).map((b) => ({ ...b, k: layKey(b.k) }));
const layOff = (page) => (layCfg().off || {})[page] || [];
// "@stats/panel:top games" -> ['stats', 'panel:top games']; a block of this page -> [view, key]
const layFrom = (k) => (k[0] === '@' ? [k.slice(1, k.indexOf('/')), k.slice(k.indexOf('/') + 1)] : [view, k]);

// Is this page on screen, or at least one of its blocks (on a page of your own making)? What redraws and handles clicks asks this.
function showing(page) {
  return view === page || (layOn() && layPage() && layList(view).some((b) => b.k.startsWith(`@${page}/`)));
}

// "Backlog · 12 never played" -> "backlog": numbers change, so they can't be part of the name
function layName(el) {
  const h = el.querySelector('h1, h2, h3, .stat-label');
  const t = h ? ([...h.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()) || h).textContent : '';
  return t.split(/[·(]/)[0].replace(/\d+/g, '').trim();
}

// A heading and what follows it are loose siblings on some pages: put them in one box so they travel together
function layWrap(box) {
  let group = null;
  for (const el of [...box.children]) {
    if (el.matches('.lay-group')) { group = null; continue; }
    if (el.matches(LAY_HEADS)) {
      group = document.createElement('div');
      group.className = 'lay-group';
      el.before(group);
    } else if (el.matches('.section, .lay-group')) group = null;
    if (group) group.append(el);
  }
}

function layCollect(root = content, page = view) {
  const out = [], flat = [], seen = {};
  const walk = (box) => {
    layWrap(box);
    for (const el of box.children) {
      if (el.matches('datalist, template, style, script') || el.hidden) continue;
      if (el.matches(LAY_BOXES)) { flat.push(el); walk(el); continue; }
      const pos = getComputedStyle(el).position;
      if (pos === 'absolute' || pos === 'fixed' || pos === 'sticky') continue;
      const base = layKey(`${el.classList[0] || el.tagName.toLowerCase()}:${layName(el).toLowerCase()}`);
      seen[base] = (seen[base] || 0) + 1;
      const k = seen[base] > 1 ? `${base}#${seen[base]}` : base, info = widgetOf(page, k);
      out.push({ el, k, info, label: info.name });
    }
  };
  walk(root);
  return { out, flat };
}

// Lets another page draw itself off screen, and gives its blocks: Map(key -> element). The page's own code does the drawing,
// so a block looks and works the same wherever it is.
function layStage(page) {
  const stage = $('#layStage'), real = [view, content];
  stage.innerHTML = '';
  view = page; content = stage;
  try { VIEWS[page](); } catch (e) { console.error(e); } finally { [view, content] = real; }
  return new Map(layCollect(stage, page).out.map((b) => [b.k, b.el]));
}

// Puts the blocks of other pages that belong here at the end of the page; layApply then gives them their place
function layGuests(list) {
  const out = [];
  const pages = new Set(list.filter((b) => b.k[0] === '@').map((b) => layFrom(b.k)[0]));
  for (const page of pages) {
    if (!(page in PAGE_NAMES) || page === view) continue;
    const drawn = layStage(page), stage = $('#layStage');
    const extras = document.createElement('div'); // lists the text boxes of a block pick from
    extras.className = 'lay-guest lay-lists';
    extras.append(...$$('datalist', stage));
    content.append(extras);
    for (const b of list) {
      const [from, key] = layFrom(b.k), el = b.k[0] === '@' && from === page && drawn.get(key);
      if (!el) continue;
      // the boxes around it carry colours and data (a gacha game's, say), so an empty copy of them comes along
      let shell = null;
      for (let up = el.parentElement; up && up !== stage; up = up.parentElement) {
        const c = up.cloneNode(false);
        c.classList.add('lay-flat');
        if (shell) c.append(shell); else c.append(el.cloneNode(false));
        shell = c;
      }
      const outer = document.createElement('div');
      outer.className = 'lay-guest lay-flat';
      if (shell) { let spot = shell; while (spot.firstElementChild) spot = spot.firstElementChild; spot.replaceWith(el); outer.append(shell); } else outer.append(el);
      content.append(outer);
      const info = widgetOf(page, key);
      out.push({ el, k: b.k, info, label: info.name });
    }
    stage.innerHTML = '';
  }
  return out;
}

const layInner = () => {
  const cs = getComputedStyle(content), r = content.getBoundingClientRect();
  const left = r.left + parseFloat(cs.paddingLeft), width = content.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  return { left, top: r.top + parseFloat(cs.paddingTop), col: (width + LAY_GAP) / LAY_COLS };
};
const layMin = (b, col) => Math.min(LAY_COLS, Math.max(1, Math.ceil((b.info.min + LAY_GAP) / col)));

// Every block as high up as it goes in its columns, in list order. Fills in b.y (px) and returns the total height.
function layPack(list) {
  const bottom = new Array(LAY_COLS).fill(0);
  for (const b of list) {
    let y = 0;
    for (let c = b.cx; c < b.cx + b.cw; c++) y = Math.max(y, bottom[c]);
    b.y = y;
    for (let c = b.cx; c < b.cx + b.cw; c++) bottom[c] = y + b.h;
  }
  return Math.max(...bottom);
}

function layPlace() {
  const { col } = layInner();
  // In a narrow window a block may need more columns than you gave it, and must stay inside. What you chose is kept for later.
  for (const b of layBlocks) {
    b.cw = clamp(b.w, layMin(b, col), b.info.maxW);
    b.cx = clamp(b.x, 0, LAY_COLS - b.cw);
    b.el.style.gridColumn = `${b.cx + 1} / span ${b.cw}`;
    b.el.style.minHeight = b.mh ? `${Math.min(b.mh, b.info.maxH)}px` : '';
  }
  for (const b of layBlocks) b.h = Math.ceil((b.el.offsetHeight + LAY_GAP) / LAY_ROW) * LAY_ROW;
  const total = layPack(layBlocks);
  for (const b of layBlocks) b.el.style.gridRow = `${b.y / LAY_ROW + 1} / span ${b.h / LAY_ROW}`;
  // the Gacha page's backdrop sticks to the view for as long as its grid area lasts, so give it the whole page
  const bg = content.querySelector(':scope > .gx-bg');
  if (bg) bg.style.gridArea = `1 / 1 / span ${Math.max(1, total / LAY_ROW)} / span ${LAY_COLS}`;
}

const layResize = new ResizeObserver(() => { if (content.classList.contains('lay')) layPlace(); });

// Called after every redraw of a page
function layApply() {
  layResize.disconnect();
  $$('.lay-guest', content).forEach((el) => el.remove());
  const saved = layPage() ? layList(view) : [], off = new Set(layPage() ? layOff(view) : []);
  const active = layOn() && layPage() && (layEditing || saved.length || off.size);
  document.body.classList.toggle('lay-edit', layEditing && layPage());
  if (!active) {
    if (content.classList.contains('lay')) content.classList.remove('lay');
    layBlocks = []; layWatch.takeRecords();
    return;
  }
  // measure the page the way it draws itself: that is where a block goes until you move it
  content.classList.remove('lay');
  $$('.lay-flat', content).forEach((el) => el.classList.remove('lay-flat'));
  $$('.lay-b, .lay-off', content).forEach((el) => { el.classList.remove('lay-off'); el.style.gridArea = ''; el.style.minHeight = ''; });
  $$('.lay-x', content).forEach((el) => el.remove());
  const { out: own, flat } = layCollect();
  const { left, col } = layInner();
  for (const b of own) {
    const r = b.el.getBoundingClientRect();
    b.x = clamp(Math.round((r.left - left) / col), 0, LAY_COLS - 1);
    b.w = clamp(Math.round((r.right + LAY_GAP - left) / col) - b.x, 1, LAY_COLS - b.x);
    b.mh = 0;
  }
  layOffEls = new Map(own.filter((b) => off.has(b.k)).map((b) => [b.k, b.el]));
  for (const el of layOffEls.values()) el.classList.add('lay-off');
  const out = own.filter((b) => !off.has(b.k));
  // then your own places. A block the saved layout doesn't know (new, or only there sometimes) follows its neighbour.
  const at = new Map(saved.map((s, i) => [s.k, i]));
  let last = -1;
  out.forEach((b, i) => {
    if (at.has(b.k)) last = b.o = at.get(b.k); else b.o = last + (i + 1) / (out.length + 1);
  });
  for (const b of layGuests(saved)) { b.o = at.get(b.k); out.push(b); }
  for (const b of out) if (at.has(b.k)) { const s = saved[at.get(b.k)]; b.x = s.x; b.w = s.w; b.mh = s.h || 0; }
  if (saved.length) out.sort((a, b) => a.o - b.o);
  layBlocks = out;
  flat.forEach((el) => el.classList.add('lay-flat'));
  content.classList.add('lay');
  for (const b of out) {
    b.el.classList.add('lay-b');
    b.el.classList.toggle('lay-tall', b.mh > 0);
    b.el.classList.toggle('lay-drag', !!layDrag && layDrag.k === b.k);
    if (layEditing) {
      b.el.tabIndex = 0;
      b.el.setAttribute('aria-label', `${b.label}. Arrow keys move it, Shift and arrows resize it, Delete removes it`);
      const x = document.createElement('button');
      x.className = 'lay-x'; x.textContent = '✕'; x.title = `Remove ${b.label} from this page`; x.setAttribute('aria-label', x.title);
      b.el.append(x);
    }
  }
  if (!out.length) {
    const note = document.createElement('div');
    note.className = 'empty lay-guest';
    note.style.gridColumn = '1 / -1';
    note.innerHTML = `<strong>This page is empty</strong>${layEditing ? 'Press + Add to put something on it.' : 'Click the arrows button in the sidebar, then + Add.'}`;
    content.append(note);
  }
  layPlace();
  for (const b of out) layResize.observe(b.el);
  layResize.observe(content);
  layWatch.takeRecords();
}

// Some pages redraw themselves without render(): catch that before it is painted
const layWatch = new MutationObserver(() => { const y = layScroll; layApply(); if (layBlocks.length) { content.scrollTop = y; hydrateIcons(); } });

function laySave(patch) {
  return saveSetting('uiLayout', { ...layCfg(), ...patch });
}
const layEntries = () => layBlocks.map(({ k, x, w, mh }) => ({ k, x, w, ...(mh ? { h: mh } : {}) }));
function laySavePage() {
  const list = layEntries();
  // keep the places of blocks that aren't showing right now (Now playing, an update banner), next to the same neighbour
  const old = layList(view), here = new Set(list.map((b) => b.k));
  old.forEach((b, i) => {
    if (here.has(b.k)) return;
    const before = i ? list.findIndex((x) => x.k === old[i - 1].k) : -1;
    list.splice(before + 1, 0, b);
  });
  return laySave({ pages: { ...(layCfg().pages || {}), [view]: list } });
}

// ---------- removing, adding, moving to another page ----------
const without = (list, k) => (list || []).filter((x) => (x.k || x) !== k);

async function layRemove(b) {
  await laySavePage(); // the others stay where they are
  const [page, key] = layFrom(b.k), cfg = layCfg();
  const patch = { pages: { ...cfg.pages, [view]: without(cfg.pages[view], b.k) } };
  if (page === view) patch.off = { ...cfg.off, [view]: [...without(layOff(view), key), key] };
  await laySave(patch);
  render();
  toast(`${b.label} removed. + Add brings it back`);
}

// Brings a widget (a registry id) to this page. It leaves the page it was on, unless it may be on several at once.
async function layAdd(id) {
  await laySavePage();
  const page = id.slice(0, id.indexOf('/')), key = id.slice(page.length + 1), info = widgetOf(page, key), cfg = layCfg();
  const pages = { ...cfg.pages }, off = { ...cfg.off };
  const k = page === view ? key : `@${id}`;
  if (page === view || !info.repeat) for (const p of Object.keys(pages)) if (p !== view && page !== p) pages[p] = without(pages[p], `@${id}`);
  if (page === view) off[page] = without(off[page], key);
  else {
    if (info.fixed) return;
    if (!info.repeat) off[page] = [...without(off[page], key), key];
  }
  // in view: before the first block that starts below the top of what you see
  const list = without(pages[view], k), y = content.scrollTop;
  const next = layBlocks.find((b) => b.y >= y && !(y < 40 && b.info.fixed));
  const i = next ? list.findIndex((b) => b.k === next.k) : -1;
  list.splice(i < 0 ? list.length : i, 0, { k, x: 0, w: info.w });
  pages[view] = list;
  await laySave({ pages, off });
  render();
  const b = layBlocks.find((x) => x.k === k);
  if (b) { b.el.focus({ preventScroll: true }); b.el.scrollIntoView({ block: 'nearest' }); } else toast(`${info.name} is added. It shows up when there is something in it`);
}

// This page as it was. Blocks that moved here go home again, and this page's own blocks come back from wherever they went.
function layResetPage() {
  const cfg = layCfg(), pages = { ...cfg.pages }, off = { ...cfg.off };
  for (const b of layList(view)) if (b.k[0] === '@') { const [p, key] = layFrom(b.k); if (!widgetOf(p, key).repeat) off[p] = without(off[p], key); }
  delete pages[view]; delete off[view];
  for (const p of Object.keys(pages)) pages[p] = pages[p].filter((b) => !b.k.startsWith(`@${view}/`) || widgetOf(...layFrom(b.k)).repeat);
  return laySave({ pages, off });
}

// The "+ Add" window: a small live picture of each block, drawn by its own page
function layPicker() {
  const navOf = (p) => $(`.sidebar [data-view="${p}"]`);
  const placed = {}; // id -> page it is on now, for blocks that left their own page
  for (const p of Object.keys(layCfg().pages || {})) for (const b of layList(p)) if (b.k[0] === '@') placed[b.k.slice(1)] = p;
  const here = new Set(layList(view).filter((b) => b.k[0] === '@').map((b) => b.k.slice(1)));
  const groups = { here: [], free: [], other: [] };
  const shot = {}; // id -> element to make the picture from
  for (const [key, el] of layOffEls) shot[`${view}/${key}`] = el;
  for (const key of layOff(view)) { const w = widgetOf(view, key); (placed[w.id] ? groups.other : groups.here).push(w); }
  for (const p of Object.keys(PAGE_NAMES)) {
    if (p === view || (navOf(p) && navOf(p).hidden)) continue;
    const drawn = layStage(p);
    for (const w of WIDGETS) {
      if (w.page !== p || w.fixed || here.has(w.id)) continue;
      const el = drawn.get(w.key);
      if (el) shot[w.id] = el.cloneNode(true);
      (layOff(p).includes(w.key) && !placed[w.id] ? groups.free : groups.other).push(w);
    }
  }
  $('#layStage').innerHTML = '';
  const card = (w) => {
    const home = w.page === view, where = placed[w.id] || w.page, ok = home || shot[w.id];
    const note = !ok ? 'Nothing to show right now' : home && !placed[w.id] ? 'Removed from this page' : layOff(w.page).includes(w.key) && !placed[w.id] ? 'Not on any page' : w.repeat ? `Also stays on ${PAGE_NAMES[where]}` : `Moves here from ${PAGE_NAMES[where]}`;
    return `<button class="lay-card" data-layadd="${esc(w.id)}"${ok ? '' : ' disabled'}><span class="lay-shot" aria-hidden="true"></span><b>${w.icon} ${esc(w.name)}</b><small>${esc(w.desc)}</small><em>${esc(note)}</em></button>`;
  };
  const block = (title, list) => (list.length ? `<h4>${title}</h4><div class="lay-cards">${list.map(card).join('')}</div>` : '');
  modalBody.innerHTML = `<h3>Add to ${esc(PAGE_NAMES[view])}</h3>
    <input type="search" class="text-in" id="layFind" placeholder="Search blocks…" aria-label="Search blocks" autocomplete="off" spellcheck="false">
    <div class="lay-list">${block('Removed from this page', groups.here)}${block('Removed from other pages', groups.free)}${block('On your other pages', groups.other)}</div>
    <div class="actions"><button class="btn" data-layclose>Close</button></div>`;
  modal.hidden = false;
  for (const c of $$('[data-layadd]', modalBody)) {
    const el = shot[c.dataset.layadd], box = $('.lay-shot', c);
    if (!el) { box.textContent = widgetOf(...(([p, ...k]) => [p, k.join('/')])(c.dataset.layadd.split('/'))).icon; continue; }
    const pic = el.cloneNode(true);
    pic.classList.remove('lay-off', 'lay-b', 'lay-tall');
    pic.removeAttribute('style'); pic.inert = true;
    for (const x of [pic, ...pic.querySelectorAll('*')]) for (const a of [...x.attributes]) if (a.name === 'id' || a.name === 'tabindex' || a.name.startsWith('data-')) x.removeAttribute(a.name);
    const w = widgetById.get(c.dataset.layadd);
    const width = w && w.w <= 6 ? 220 : w && w.w <= 12 ? 460 : 900;
    pic.style.cssText = `width:${width}px;transform:scale(${(box.clientWidth || 210) / width});transform-origin:0 0;margin:0`;
    box.append(pic);
  }
  $('#layFind').focus();
}

// ---------- sidebar order ----------
let navHome = null; // the buttons in their normal order
const navKey = (el) => el.dataset.view || `sep${$$('.nav-sep').indexOf(el)}`;
function layNav() {
  const nav = $('#nav');
  if (!navHome) { navHome = [...nav.children]; navHome.forEach((el) => { el.dataset.nk = navKey(el); }); }
  const order = (layOn() && (prefs.settings.uiLayout || {}).nav) || [];
  const rank = (el) => { const i = order.indexOf(el.dataset.nk); return i < 0 ? 1000 + navHome.indexOf(el) : i; };
  const want = [...navHome].sort((a, b) => rank(a) - rank(b));
  if (want.some((el, i) => nav.children[i] !== el)) nav.append(...want);
  $('#layoutBtn').hidden = !layOn();
}

// ---------- edit mode ----------
function layEdit(on) {
  if (on && !layPage()) setView('home');
  layEditing = on;
  layDrag = null;
  $('#layoutBtn').classList.toggle('active', on);
  $('#layBar').hidden = !on;
  content.style.cursor = '';
  render(); // a page you didn't change goes back to how it draws itself
}

// Which edges of a block the pointer is on: '' (the middle), one, or two for a corner
function layEdges(r, e) {
  const zx = Math.min(14, r.width / 5), zy = Math.min(14, r.height / 4);
  const l = e.clientX < r.left + zx, rt = e.clientX > r.right - zx, t = e.clientY < r.top + zy, b = e.clientY > r.bottom - zy;
  return (l ? 'l' : rt ? 'r' : '') + (t ? 't' : b ? 'b' : '');
}
const LAY_CURSOR = { l: 'ew-resize', r: 'ew-resize', t: 'ns-resize', b: 'ns-resize', lt: 'nwse-resize', rb: 'nwse-resize', rt: 'nesw-resize', lb: 'nesw-resize' };

// Moves b to where its top would be y (content px), among the blocks that share its columns
function layInsert(b, y) {
  // where the others would be without this one, so its own place can't make the page jump back and forth
  const rest = layBlocks.filter((x) => x !== b);
  layPack(rest);
  const i = rest.findIndex((o) => o.cx < b.cx + b.cw && o.cx + o.cw > b.cx && o.y + o.h / 2 > y);
  rest.splice(i < 0 ? rest.length : i, 0, b);
  layBlocks = rest;
}

// Width in columns, height in steps of 20 px. Never narrower than its minimum, and never shorter than what is in it.
function laySetW(b, x, w) {
  b.x = x; b.w = w;
  layPlace();
  if (!b.wide) for (let i = 0; i < LAY_COLS && b.el.scrollWidth > b.el.clientWidth + 1 && b.w < Math.min(b.info.maxW, LAY_COLS - b.x); i++) { b.w = b.cw + 1; layPlace(); }
}
function laySetH(b, px) {
  b.el.style.minHeight = '';
  const natural = b.el.offsetHeight;
  b.mh = px <= natural + LAY_SNAP / 2 ? 0 : Math.min(b.info.maxH, Math.round(px / LAY_SNAP) * LAY_SNAP);
  b.el.classList.toggle('lay-tall', b.mh > 0);
}

function layTarget(d) {
  const { left, top, col } = layInner();
  const b = layBlocks.find((x) => x.k === d.k);
  if (!b) return;
  const yOf = (py) => py - top + content.scrollTop;
  if (!d.edges) {
    b.x = b.cx = clamp(Math.round((d.px - d.dx - left) / col), 0, LAY_COLS - b.cw);
    layInsert(b, yOf(d.py - d.dy));
    return layPlace();
  }
  const min = layMin(b, col);
  if (d.edges.includes('r')) laySetW(b, b.cx, clamp(Math.round((d.px + LAY_GAP - left) / col) - b.cx, min, Math.min(b.info.maxW, LAY_COLS - b.cx)));
  if (d.edges.includes('l')) { const right = b.cx + b.cw, x = clamp(Math.round((d.px - left) / col), Math.max(0, right - b.info.maxW), right - min); laySetW(b, x, right - x); }
  if (d.edges.includes('b')) laySetH(b, yOf(d.py) - b.y);
  // blocks always rest against the one above, so pulling the top edge up makes this one taller and, past a neighbour, puts it above it
  if (d.edges.includes('t')) { laySetH(b, d.bottom - yOf(d.py)); layInsert(b, yOf(d.py)); }
  layPlace();
}

// near the top or bottom edge the page scrolls along
function layAutoScroll() {
  if (!layDrag) return;
  const r = content.getBoundingClientRect(), d = layDrag;
  const v = d.py < r.top + 50 ? -10 : d.py > r.bottom - 50 ? 10 : 0;
  if (v && d.moved) { const was = content.scrollTop; content.scrollTop += v; if (content.scrollTop !== was) layTarget(d); }
  requestAnimationFrame(layAutoScroll);
}

function layEnd(keep) {
  if (!layDrag) return;
  const moved = layDrag.moved;
  layDrag = null;
  $('#layTag').hidden = true;
  $$('.lay-drag', content).forEach((el) => el.classList.remove('lay-drag'));
  if (keep && moved) laySavePage(); else layApply();
}

function initLayoutEdit() {
  layWatch.observe(content, { childList: true });
  content.addEventListener('scroll', () => { layScroll = content.scrollTop; }, { passive: true });
  const editingHere = (e) => layEditing && layPage() && content.contains(e.target);
  // by place when the pointer is just outside a rounded corner: that is still where you grab it
  const inside = (r, e) => e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  const blockOf = (e) => { const el = e.target.closest('.lay-b'); return layBlocks.find((x) => (el ? x.el === el : inside(x.el.getBoundingClientRect(), e))); };

  // while editing, a page only drags: nothing on it can be clicked, opened or launched, except the remove buttons
  for (const type of ['click', 'dblclick', 'contextmenu', 'dragstart']) {
    document.addEventListener(type, (e) => {
      if (!editingHere(e)) return;
      e.preventDefault(); e.stopPropagation();
      if (type === 'click' && e.target.closest('.lay-x')) { const b = blockOf(e); if (b) layRemove(b); }
    }, true);
  }
  content.addEventListener('pointerdown', (e) => {
    if (!editingHere(e) || e.button || e.target.closest('.lay-x')) return;
    const b = blockOf(e);
    if (!b) return;
    e.preventDefault();
    b.el.focus({ preventScroll: true });
    const r = b.el.getBoundingClientRect(), { top } = layInner();
    b.wide = b.el.scrollWidth > b.el.clientWidth + 1; // something in it sticks out on purpose (a glow): that is no reason to refuse a width
    layDrag = { k: b.k, edges: layEdges(r, e), dx: e.clientX - r.left, dy: e.clientY - r.top, px: e.clientX, py: e.clientY, bottom: r.bottom - top + content.scrollTop, moved: false };
    b.el.classList.add('lay-drag');
    content.setPointerCapture(e.pointerId); // the page, not the block: a redraw can replace the block mid-drag
    layAutoScroll();
  });
  content.addEventListener('pointermove', (e) => {
    if (!layDrag) {
      if (!layEditing) return;
      const b = editingHere(e) && !e.target.closest('.lay-x') && blockOf(e);
      if (b) b.el.style.cursor = LAY_CURSOR[layEdges(b.el.getBoundingClientRect(), e)] || '';
      return;
    }
    if (!layDrag.moved && Math.abs(e.clientX - layDrag.px) + Math.abs(e.clientY - layDrag.py) < 4) return;
    Object.assign(layDrag, { px: e.clientX, py: e.clientY, moved: true });
    layTarget(layDrag);
    const b = layBlocks.find((x) => x.k === layDrag.k), tag = $('#layTag');
    if (!b) return;
    tag.textContent = layDrag.edges ? `${b.label} · ${b.cw} of ${LAY_COLS} columns · ${b.el.offsetHeight} px` : b.label;
    tag.hidden = false;
    tag.style.transform = `translate(${Math.min(e.clientX + 14, innerWidth - tag.offsetWidth - 8)}px, ${Math.min(e.clientY + 14, innerHeight - 34)}px)`;
  });
  content.addEventListener('pointerup', () => layEnd(true));
  content.addEventListener('pointercancel', () => layEnd(false));

  // capture on window: Esc would otherwise hide Nexus
  window.addEventListener('keydown', (e) => {
    if (!layEditing || !modal.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return layDrag ? layEnd(false) : layEdit(false); }
    const i = layBlocks.findIndex((x) => x.el === document.activeElement);
    if (i < 0) return;
    const b = layBlocks[i];
    if (e.key === 'Delete') { e.preventDefault(); e.stopPropagation(); return layRemove(b); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); return; }
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!step) return;
    e.preventDefault(); e.stopPropagation();
    const updown = /Up|Down/.test(e.key), { col } = layInner();
    if (e.shiftKey && updown) laySetH(b, b.el.offsetHeight + step * LAY_SNAP);
    else if (updown) { const j = clamp(i + step, 0, layBlocks.length - 1); layBlocks.splice(i, 1); layBlocks.splice(j, 0, b); }
    else if (e.shiftKey) laySetW(b, b.cx, clamp(b.cw + step, layMin(b, col), Math.min(b.info.maxW, LAY_COLS - b.cx)));
    else b.x = clamp(b.cx + step, 0, LAY_COLS - b.cw);
    layPlace();
    b.el.scrollIntoView({ block: 'nearest' });
    laySavePage();
  }, true);

  // sidebar: drag a button up or down. A plain click still changes page, so every page can be edited in one go.
  const nav = $('#nav');
  let navDrag = null;
  nav.addEventListener('pointerdown', (e) => { const el = e.target.closest('#nav > *'); if (layEditing && el && !e.button) navDrag = { el, y: e.clientY, moved: false }; });
  window.addEventListener('pointermove', (e) => {
    if (!navDrag) return;
    if (!navDrag.moved && Math.abs(e.clientY - navDrag.y) < 6) return;
    navDrag.moved = true;
    navDrag.el.classList.add('lay-drag');
    const next = [...nav.children].find((c) => { if (c === navDrag.el || c.hidden) return false; const r = c.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
    if (next !== navDrag.el.nextElementSibling) nav.insertBefore(navDrag.el, next || null);
  });
  window.addEventListener('pointerup', () => {
    if (!navDrag) return;
    const d = navDrag; navDrag = null;
    d.el.classList.remove('lay-drag');
    if (!d.moved) return;
    // the click that ends a drag must not open the page
    const eat = (e) => { if (e.target.closest('#nav')) { e.preventDefault(); e.stopPropagation(); } };
    window.addEventListener('click', eat, true);
    setTimeout(() => window.removeEventListener('click', eat, true), 60);
    laySave({ nav: [...nav.children].map((el) => el.dataset.nk) });
  });

  $('#layoutBtn').addEventListener('click', () => layEdit(!layEditing));
  $('#layBar').addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-lay-done]')) return layEdit(false);
    if (t.closest('[data-lay-add]')) return layPage() ? layPicker() : toast('Open a page that can be edited first');
    if (t.closest('[data-lay-reset]')) return layPage() && confirmClick(t, async () => { t.textContent = 'Reset page'; t.classList.remove('armed'); await layResetPage(); render(); });
    if (t.closest('[data-lay-resetall]')) return confirmClick(t, async () => { t.textContent = 'Reset everything'; t.classList.remove('armed'); await saveSetting('uiLayout', {}); layNav(); render(); });
  });
  // the "+ Add" window
  modalBody.addEventListener('click', (e) => {
    if (e.target.closest('[data-layclose]')) return closeModal();
    const c = e.target.closest('[data-layadd]');
    if (c) { closeModal(); layAdd(c.dataset.layadd); }
  });
  modalBody.addEventListener('input', (e) => {
    if (e.target.id !== 'layFind') return;
    const q = e.target.value.trim().toLowerCase();
    $$('.lay-card', modalBody).forEach((c) => { c.hidden = !!q && ![...c.children].slice(1).some((x) => x.textContent.toLowerCase().includes(q)); });
    $$('.lay-list > h4', modalBody).forEach((h) => { h.hidden = !$$('.lay-card:not([hidden])', h.nextElementSibling).length; });
  });
}
