// Overwatch page: your competitive match log (auto-detected from your stats, or typed in here) turned into statistics.
let owMatches = [];
let owLastRole = '', owLastMode = 'competitive';
let owPeriod = 'all', owRole = 'all', owMode = 'all', owLoaded = false, owProfile = null, owProfileAt = 0;
let owNewHeroes = []; // heroes picked for the match being added (you can play more than one)
let owNewMaps = []; // Stadium: the maps of the rounds played (each round is on a different map)

const OW_DAY = 86400000;
const owPct = (w, n) => (n ? Math.round((w / n) * 100) : null);
const owCls = (p) => (p == null ? '' : p >= 55 ? 'good' : p < 47 ? 'bad' : '');
const owDate = (t) => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

function owFiltered() {
  const now = Date.now();
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const since = { today: d0.getTime(), week: now - 7 * OW_DAY, month: now - 30 * OW_DAY, all: 0 }[owPeriod] || 0;
  return owMatches.filter((m) => /overwatch/i.test(m.game || 'overwatch') && m.t >= since && (owMode === 'all' || OW.modeOf(m) === owMode) && (owRole === 'all' || (m.role || OW.roleOf(m.hero)) === owRole)).sort((a, b) => a.t - b.t);
}

// group rows by a key -> [{ key, n, w, l, d, wr }]
function owGroup(list, keyFn, minGames = 1) {
  const g = new Map();
  for (const m of list) {
    for (const k of [].concat(keyFn(m))) { // a match with several heroes counts for each of them
      if (!k) continue;
      const x = g.get(k) || { key: k, n: 0, w: 0, l: 0, d: 0 };
      x.n++; x[m.r]++;
      g.set(k, x);
    }
  }
  return [...g.values()].filter((x) => x.n >= minGames).map((x) => ({ ...x, wr: owPct(x.w, x.w + x.l) }));
}

function owBars(rows, { limit = 10, empty = 'Nothing logged yet' } = {}) {
  if (!rows.length) return `<div class="ow-empty">${empty}</div>`;
  return rows.slice(0, limit).map((r) => `<div class="ow-bar"><span class="ow-bar-name" title="${esc(r.key)}">${esc(r.key)}</span>
    <span class="ow-bar-track"><i class="${owCls(r.wr)}" style="width:${r.wr == null ? 0 : r.wr}%"></i></span>
    <span class="ow-bar-val"><b>${r.wr == null ? '–' : r.wr + '%'}</b> <small>${r.w}-${r.l}${r.d ? '-' + r.d : ''}</small></span></div>`).join('');
}

function owStreaks(list) {
  let cur = 0, curKind = '', bestW = 0, worstL = 0, w = 0, l = 0;
  for (const m of list) {
    if (m.r === 'w') { w++; l = 0; bestW = Math.max(bestW, w); } else if (m.r === 'l') { l++; w = 0; worstL = Math.max(worstL, l); } else { w = 0; l = 0; }
  }
  for (let i = list.length - 1; i >= 0; i--) { const r = list[i].r; if (r === 'd') break; if (!curKind) curKind = r; if (r === curKind) cur++; else break; }
  return { cur, curKind, bestW, worstL };
}

// a session = games less than 90 minutes apart
function owSessions(list) {
  const out = [];
  for (const m of list) {
    const s = out[out.length - 1];
    if (s && m.t - s.end < 90 * 60000) { s.games.push(m); s.end = m.t; } else out.push({ start: m.t, end: m.t, games: [m] });
  }
  return out;
}

function owLine(points, { w = 340, h = 90, min = null, max = null, ref = null } = {}) {
  if (points.length < 2) return '<div class="ow-empty">Needs a few more games</div>';
  const lo = min != null ? min : Math.min(...points), hi = max != null ? max : Math.max(...points);
  const span = hi - lo || 1;
  const x = (i) => (i / (points.length - 1)) * (w - 8) + 4, y = (v) => h - 6 - ((v - lo) / span) * (h - 12);
  const d = points.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const refLine = ref != null && ref >= lo && ref <= hi ? `<line x1="0" x2="${w}" y1="${y(ref)}" y2="${y(ref)}" stroke="currentColor" opacity=".25" stroke-dasharray="3 4"/>` : '';
  return `<svg class="ow-line" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${refLine}<path d="${d}" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>
    <div class="ow-line-lbl"><span>${Math.round(lo)}</span><span>${Math.round(hi)}</span></div>`;
}

function owColumns(items, { max = null } = {}) {
  const hi = max || Math.max(1, ...items.map((i) => i.v));
  return `<div class="ow-cols">${items.map((i) => `<div class="ow-col" title="${esc(i.tip || '')}"><span class="ow-col-bar"><i class="${i.cls || ''}" style="height:${Math.round((i.v / hi) * 100)}%"></i></span><small>${esc(i.label)}</small></div>`).join('')}</div>`;
}

const owHeroOpts = (role, mode) => OW.heroesFor(role, mode).map((h) => `<option value="${esc(h)}">`).join('');
const owOptions = (pairs, selected) => pairs.map(([k, n]) => `<option value="${k}"${k === selected ? ' selected' : ''}>${esc(n)}</option>`).join('');
// The roles you can choose in a mode: Stadium has no open queue
const owRoleOptions = (mode, selected, blank) => owOptions([['', blank], ...OW.rolesFor(mode).map((k) => [k, OW.ROLES[k]])], selected);
// Maps as chips with a box to add more (Stadium rounds), for the new-match form (key "new") or one match in the history (its id)
function owMapPicker(key, maps, placeholder) {
  return `<div class="ow-heroes ow-maps" data-owmappick="${esc(key)}">${maps.map((m) => `<span class="ow-hchip">${esc(m)}<button type="button" data-owunmap="${esc(m)}" title="Remove">×</button></span>`).join('')}<input list="owMapsStadium" placeholder="${esc(maps.length ? '+ next round' : placeholder)}" spellcheck="false"></div>`;
}
// The map box of the form: one map in competitive, a chip list in Stadium
const owMapField = (mode) => (mode === 'stadium'
  ? `<span class="ow-mapfield" data-owmapfield>${owMapPicker('new', owNewMaps, 'Maps (one per round)')}</span>`
  : `<span class="ow-mapfield" data-owmapfield><input list="owMaps" data-owf="map" placeholder="Map" spellcheck="false"></span>`);
// Heroes as chips with a box to add more: for the new-match form (key "new") or one match in the history (its id)
function owHeroPicker(key, heroes, placeholder) {
  return `<div class="ow-heroes" data-owpick="${esc(key)}">${heroes.map((h) => `<span class="ow-hchip" data-role="${OW.roleOf(h)}">${esc(h)}<button type="button" data-owunpick="${esc(h)}" title="Remove">×</button></span>`).join('')}<input list="${key === 'new' ? 'owHeroesNew' : 'owHeroes'}" placeholder="${esc(heroes.length ? '+ hero' : placeholder)}" spellcheck="false"></div>`;
}

function renderOverwatch() {
  OW.extend(prefs.owCatalog); // heroes and maps newer than this version of Nexus
  if (!owLoaded) {
    content.innerHTML = '<h1 class="page-title">Overwatch</h1><div class="loading"><div class="spinner"></div>Loading your matches…</div>';
    window.api.matchesList().then((l) => { owMatches = l || []; owLoaded = true; if (view === 'overwatch') renderOverwatch(); });
    return;
  }
  const list = owFiltered();
  const decided = list.filter((m) => m.r !== 'd');
  const W = list.filter((m) => m.r === 'w').length, L = list.filter((m) => m.r === 'l').length, D = list.filter((m) => m.r === 'd').length;
  const wr = owPct(W, W + L);
  const st = owStreaks(list);
  const srList = list.filter((m) => m.sr != null);
  const srNet = Math.round(srList.reduce((a, m) => a + m.sr, 0) * 10) / 10;
  const owSigned = (v) => (v > 0 ? '+' : '') + v + '%';
  const d0s = new Date(); d0s.setHours(0, 0, 0, 0);
  const todayRole = (k) => owMatches.filter((m) => /overwatch/i.test(m.game || 'overwatch') && m.t >= d0s.getTime() && (m.role || OW.roleOf(m.hero)) === k && m.sr != null).reduce((a, m) => a + m.sr, 0);

  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const today = list.filter((m) => m.t >= d0.getTime());
  const todayW = today.filter((m) => m.r === 'w').length, todayL = today.filter((m) => m.r === 'l').length;
  const days = new Set(list.map((m) => new Date(m.t).toDateString())).size;
  const sessions = owSessions(list);
  const bestSession = sessions.map((s) => ({ ...s, w: s.games.filter((m) => m.r === 'w').length, l: s.games.filter((m) => m.r === 'l').length })).filter((s) => s.w + s.l >= 3).sort((a, b) => (b.w / (b.w + b.l)) - (a.w / (a.w + a.l)) || b.games.length - a.games.length)[0];

  // by hero, role, map, map type
  const heroes = owGroup(list, (m) => OW.heroesOf(m)).sort((a, b) => b.n - a.n || (b.wr || 0) - (a.wr || 0));
  const roles = owGroup(list, (m) => m.role || OW.roleOf(m.hero)).map((r) => ({ ...r, key: OW.ROLES[r.key] || r.key })).sort((a, b) => b.n - a.n);
  const modes = owGroup(list, (m) => OW.MODES[OW.modeOf(m)]).sort((a, b) => b.n - a.n);
  const maps = owGroup(list, (m) => OW.mapsOf(m)).sort((a, b) => b.n - a.n || (b.wr || 0) - (a.wr || 0)); // a Stadium series counts for each of its maps
  const types = owGroup(list, (m) => OW.mapsOf(m).map((x) => OW.mapTypeOf(x))).sort((a, b) => b.n - a.n);
  const bestHero = [...heroes].filter((h) => h.n >= 5 && h.wr != null).sort((a, b) => b.wr - a.wr || b.n - a.n)[0];
  const bestMap = [...maps].filter((h) => h.n >= 3 && h.wr != null).sort((a, b) => b.wr - a.wr || b.n - a.n)[0];
  const worstMap = [...maps].filter((h) => h.n >= 3 && h.wr != null).sort((a, b) => a.wr - b.wr || b.n - a.n)[0];
  const mostHero = heroes[0];

  // when you win
  const slots = [['Night', 0, 6], ['Morning', 6, 12], ['Afternoon', 12, 18], ['Evening', 18, 24]];
  const byHour = slots.map(([label, a, b]) => { const g = decided.filter((m) => { const h = new Date(m.t).getHours(); return h >= a && h < b; }); const w = g.filter((m) => m.r === 'w').length; return { label, v: owPct(w, g.length) || 0, n: g.length, cls: owCls(owPct(w, g.length)), tip: `${g.length} games` }; });
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const byDay = dayNames.map((label, i) => { const g = decided.filter((m) => new Date(m.t).getDay() === i); const w = g.filter((m) => m.r === 'w').length; return { label, v: owPct(w, g.length) || 0, cls: owCls(owPct(w, g.length)), tip: `${g.length} games` }; });
  const perDay = [];
  for (let i = 13; i >= 0; i--) { const s = new Date(daysAgo(i)), end = daysAgo(i - 1); const g = owMatches.filter((m) => /overwatch/i.test(m.game || 'overwatch') && m.t >= s.getTime() && m.t < end); perDay.push({ label: String(s.getDate()), v: g.length, tip: `${g.length} games` }); }

  // momentum: how you do right after a win or a loss, and late in a session
  let afterW = [0, 0], afterL = [0, 0];
  for (let i = 1; i < decided.length; i++) { if (decided[i].t - decided[i - 1].t > 90 * 60000) continue; const t = decided[i - 1].r === 'w' ? afterW : afterL; t[1]++; if (decided[i].r === 'w') t[0]++; }
  const late = sessions.flatMap((s) => s.games.filter((m) => m.r !== 'd').slice(4));
  const lateW = late.filter((m) => m.r === 'w').length;
  const first = sessions.flatMap((s) => s.games.filter((m) => m.r !== 'd').slice(0, 4));
  const firstW = first.filter((m) => m.r === 'w').length;

  // rolling win rate
  const trend = [];
  for (let i = 0; i < decided.length; i++) { const win = decided.slice(Math.max(0, i - 9), i + 1); trend.push(Math.round((win.filter((m) => m.r === 'w').length / win.length) * 100)); }
  let srRun = 0; const srPts = srList.map((m) => (srRun += m.sr));

  const facts = [
    mostHero && `Most played hero: <b>${esc(mostHero.key)}</b> (${mostHero.n} games)`,
    bestHero && `Best hero (5+ games): <b>${esc(bestHero.key)}</b> at ${bestHero.wr}%`,
    bestMap && `Best map: <b>${esc(bestMap.key)}</b> at ${bestMap.wr}% (${bestMap.n} games)`,
    worstMap && worstMap.key !== (bestMap && bestMap.key) && `Nemesis map: <b>${esc(worstMap.key)}</b> at ${worstMap.wr}% (${worstMap.n} games)`,
    st.bestW > 1 && `Best win streak: <b>${st.bestW}</b>`,
    st.worstL > 1 && `Worst loss streak: <b>${st.worstL}</b>`,
    afterW[1] >= 5 && afterL[1] >= 5 && `After a win you win <b>${owPct(afterW[0], afterW[1])}%</b>; after a loss <b>${owPct(afterL[0], afterL[1])}%</b>`,
    late.length >= 8 && first.length >= 8 && `First 4 games of a session: <b>${owPct(firstW, first.length)}%</b>. Later games: <b>${owPct(lateW, late.length)}%</b>`,
    sessions.length && `Average session: <b>${(list.length / sessions.length).toFixed(1)}</b> games over ${sessions.length} session${sessions.length === 1 ? '' : 's'}`,
    bestSession && `Best session: <b>${bestSession.w}-${bestSession.l}</b> on ${new Date(bestSession.start).toLocaleDateString([], { month: 'short', day: 'numeric' })}`,
    days > 0 && `Average per day played: <b>${(list.length / days).toFixed(1)}</b> games`,
  ].filter(Boolean);
  const tips = owTips({ decided, st, todayW, todayL, afterW, afterL, first, firstW, late, lateW, worstMap });

  const heroOpts = OW.allHeroes().map((h) => `<option value="${esc(h)}">`).join('');
  const mapOpts = OW.mapsFor('competitive').map((h) => `<option value="${esc(h)}">`).join('');
  const stadiumMapOpts = OW.mapsFor('stadium').map((h) => `<option value="${esc(h)}">`).join('');
  const history = [...list].reverse().slice(0, 120);

  content.innerHTML = `
    <h1 class="page-title">Overwatch</h1>
    <div class="page-sub">Your competitive log. Add your wins and losses here, or let Nexus notice them from your stats.
      <select data-owperiod>${[['all', 'All time'], ['month', 'Last 30 days'], ['week', 'Last 7 days'], ['today', 'Today']].map(([k, n]) => `<option value="${k}"${k === owPeriod ? ' selected' : ''}>${n}</option>`).join('')}</select>
      <select data-owmode>${owOptions([['all', 'All modes'], ['competitive', 'Competitive'], ['stadium', 'Stadium']], owMode)}</select>
      <select data-owrole>${owOptions([['all', 'All roles'], ...Object.entries(OW.ROLES)], owRole)}</select></div>
    <datalist id="owHeroes">${heroOpts}</datalist><datalist id="owHeroesNew">${owHeroOpts(owLastRole, owLastMode)}</datalist><datalist id="owMaps">${mapOpts}</datalist><datalist id="owMapsStadium">${stadiumMapOpts}</datalist>

    <div class="stat-grid">
      <div class="stat-card"><div class="stat-num">${list.length}</div><div class="stat-label">Games logged</div></div>
      <div class="stat-card"><div class="stat-num"><span class="ow-w">${W}</span>–<span class="ow-l">${L}</span>${D ? `<small> ${D}D</small>` : ''}</div><div class="stat-label">Record</div></div>
      <div class="stat-card"><div class="stat-num ${owCls(wr)}">${wr == null ? '–' : wr + '%'}</div><div class="stat-label">Win rate</div></div>
      <div class="stat-card"><div class="stat-num">${st.cur ? `${st.cur}<small> ${st.curKind === 'w' ? 'win' : 'loss'}${st.cur === 1 ? '' : st.curKind === 'w' ? 's' : 'es'}</small>` : '–'}</div><div class="stat-label">Current streak</div></div>
      <div class="stat-card"><div class="stat-num">${todayW}–${todayL}</div><div class="stat-label">Today</div></div>
      <div class="stat-card"><div class="stat-num">${srList.length ? owSigned(srNet) : '–'}</div><div class="stat-label">Rank progress (from entries)</div></div>
      <div class="stat-card"><div class="stat-num ow-roles">${['tank', 'damage', 'support'].map((k) => { const v = Math.round(todayRole(k) * 10) / 10; return `<small>${OW.ROLES[k].slice(0, 1)}</small> <span class="${v > 0 ? 'ow-w' : v < 0 ? 'ow-l' : ''}">${owSigned(v)}</span>`; }).join(' ')}</div><div class="stat-label">Today by role (T / D / S)</div></div>
    </div>

    <div class="panel ow-log">
      <h3>Add a match</h3>
      <div class="ow-form">
        <div class="ow-res"><button class="btn ow-r w" data-owres="w">Win</button><button class="btn ow-r l" data-owres="l">Loss</button><button class="btn ow-r d" data-owres="d">Draw</button></div>
        <select data-owf="mode" title="Game mode">${owOptions(Object.entries(OW.MODES), owLastMode)}</select>
        <select data-owf="role" title="Role you played">${owRoleOptions(owLastMode, owLastRole, 'Role')}</select>
        ${owHeroPicker('new', owNewHeroes, 'Hero (add more if you switched)')}
        ${owMapField(owLastMode)}
        <input data-owf="sr" type="number" step="0.1" placeholder="Role % ±" title="Rank progress for this role, e.g. 25 or -18" style="width:96px">
        <input data-owf="note" placeholder="Note (optional)" style="flex:1;min-width:140px">
      </div>
      <div class="ow-hint">Pick the result to add it. Played more than one hero? Add each of them: the match counts for every hero you played. In Stadium, add the map of each round and only Stadium’s own heroes and maps are offered. Hero and map are optional, and you can fill them in later in the history below.</div>
    </div>

    <div class="panel-grid">
      <div class="panel"><h3>Win rate by hero</h3>${owBars(heroes, { empty: 'Add heroes to your matches (or turn on automatic logging in Settings) to see this.' })}</div>
      <div class="panel"><h3>Win rate by map</h3>${owBars(maps, { empty: 'Add maps to your matches to see this.' })}</div>
      <div class="panel"><h3>By mode</h3>${owBars(modes)}<h3 style="margin-top:18px">By role</h3>${owBars(roles)}<h3 style="margin-top:18px">By map type</h3>${owBars(types, { empty: 'Map types appear once maps are logged' })}</div>
      <div class="panel"><h3>Win rate trend <small>rolling 10 games</small></h3>${owLine(trend, { min: 0, max: 100, ref: 50 })}</div>
      <div class="panel"><h3>Rank progress <small>running total of your entries, %</small></h3>${owLine(srPts)}</div>
      <div class="panel"><h3>Games per day <small>last 14 days</small></h3>${owColumns(perDay)}</div>
      <div class="panel"><h3>Win rate by time of day</h3>${owColumns(byHour, { max: 100 })}</div>
      <div class="panel"><h3>Win rate by weekday</h3>${owColumns(byDay, { max: 100 })}</div>
      <div class="panel ow-facts"><h3>Fun facts</h3>${facts.length ? facts.map((f) => `<div>${f}</div>`).join('') : '<div class="ow-empty">Log a few matches to unlock these</div>'}</div>
      <div class="panel" id="owCareer"><h3>Career <small>from the public stats site</small></h3><div class="ow-empty">Loading…</div></div>
      <div class="panel ow-tips"><h3>Tips <small>from your recent games</small></h3>${tips.length ? tips.map((t) => `<div>💡 ${esc(t)}</div>`).join('') : '<div class="ow-empty">Log a few more matches and the tips start talking.</div>'}</div>
      <div class="panel ow-photo" id="owPhoto"></div>
    </div>

    <div class="panel ow-hist">
      <h3>Match history <small>${list.length} in this view</small></h3>
      ${history.length ? `<div class="ow-hrow head"><span>When</span><span>Result</span><span>Heroes</span><span>Map</span><span>Mode</span><span>Role</span><span>%</span><span>Note</span><span></span></div>` + history.map((m) => `
        <div class="ow-hrow${!m.hero || !m.map ? ' missing' : ''}" data-owid="${esc(m.id)}">
          <span class="ow-when">${owDate(m.t)}${m.auto ? ' <em title="Noticed from your stats">auto</em>' : ''}</span>
          <select data-owset="r"><option value="w"${m.r === 'w' ? ' selected' : ''}>Win</option><option value="l"${m.r === 'l' ? ' selected' : ''}>Loss</option><option value="d"${m.r === 'd' ? ' selected' : ''}>Draw</option></select>
          ${owHeroPicker(m.id, OW.heroesOf(m), 'hero?')}
          ${OW.modeOf(m) === 'stadium' ? owMapPicker(m.id, OW.mapsOf(m), 'maps?') : `<input list="owMaps" data-owset="map" value="${esc(m.map || '')}" placeholder="map?" spellcheck="false">`}
          <select data-owset="mode">${owOptions(Object.entries(OW.MODES), OW.modeOf(m))}</select>
          <select data-owset="role">${owRoleOptions(OW.modeOf(m), m.role || OW.roleOfAll(OW.heroesOf(m)), '–')}</select>
          <input data-owset="sr" type="number" step="0.1" value="${m.sr == null ? '' : m.sr}" placeholder="±">
          <input data-owset="note" value="${esc(m.note || '')}" placeholder="note">
          <button class="mini-btn" data-owdel title="Delete">✕</button>
        </div>`).join('') : '<div class="ow-empty">No matches yet. Add one above after a game.</div>'}
    </div>`;
  loadOwCareer();
  owPhotoPaint();
}

// Tips from the last 20 decided games: hype when it goes well, a bit of a roast when it doesn't. Each rule needs enough games or it stays quiet.
function owTips({ decided, st, todayW, todayL, afterW, afterL, first, firstW, late, lateW, worstMap }) {
  const out = [];
  const recent = decided.slice(-20);
  const ago = (t) => (t >= daysAgo(0) ? 'today' : t >= daysAgo(1) ? 'yesterday' : timeAgo(t));
  if (st.cur >= 3) out.push(st.curKind === 'l' ? `${st.cur} losses in a row. The queue isn't rigged, you're just tilted. Go touch grass.` : `${st.cur} wins in a row! You're actually cooking. Don't stop now!`);
  if (todayL >= 3 && todayL >= todayW * 2) out.push(`Today is ${todayW}-${todayL}. Close the game before it gets worse.`);
  else if (todayW >= 3 && !todayL) out.push(`Today is ${todayW}-0. Flawless. Screenshot this.`);
  if (recent.length >= 5) {
    const w = recent.filter((m) => m.r === 'w').length, wr = Math.round((w / recent.length) * 100);
    if (wr >= 60) out.push(`${wr}% over your last ${recent.length}. You're climbing, keep it up!`);
    else if (wr <= 40) out.push(`${wr}% over your last ${recent.length}. Your teammates have noticed.`);
  }
  const maps = owGroup(recent, (m) => OW.mapsOf(m));
  const badMap = maps.filter((x) => x.l >= 2 && x.l > x.w).sort((a, b) => b.l - a.l)[0];
  if (badMap) { const lastLoss = Math.max(...recent.filter((m) => m.r === 'l' && OW.mapsOf(m).includes(badMap.key)).map((m) => m.t)); out.push(`Maybe skip ${badMap.key}: you lost on it ${ago(lastLoss)}.`); }
  const goodMap = maps.filter((x) => x.w >= 3 && !x.l)[0];
  if (goodMap) out.push(`${goodMap.key} is your house: ${goodMap.w}-0 lately.`);
  const heroes = owGroup(recent, (m) => OW.heroesOf(m));
  const cold = heroes.filter((x) => x.l >= 2 && x.l >= x.w * 2).sort((a, b) => b.l - a.l)[0];
  if (cold) out.push(`Rough run on ${cold.key}: ${cold.l} losses in these games. Maybe swap.`);
  const hot = heroes.filter((x) => x.w >= 3 && x.wr >= 70 && (!cold || x.key !== cold.key)).sort((a, b) => b.w - a.w)[0];
  if (hot) out.push(`${hot.key} is working: ${hot.w} wins from ${hot.w + hot.l}. Lock them in!`);
  if (afterL[1] >= 8 && owPct(afterL[0], afterL[1]) <= 40) out.push(`After a loss you win only ${owPct(afterL[0], afterL[1])}%. Requeueing angry isn't a strategy.`);
  if (late.length >= 8 && first.length >= 8 && owPct(firstW, first.length) - owPct(lateW, late.length) >= 10) out.push(`You drop to ${owPct(lateW, late.length)}% after game 4 of a session. "One more" is lying to you.`);
  if (worstMap && worstMap.wr <= 30 && (!badMap || badMap.key !== worstMap.key)) out.push(`${worstMap.key}: ${worstMap.wr}% all time. It's not the map, but also it's the map.`);
  return out.slice(0, 6);
}

// A photo of your own on the Overwatch page. Shrunk to a JPEG so it fits in localStorage (about 5 MB per page).
const OW_PHOTO_KEY = 'ow.photo';
function owPhotoPaint() {
  const box = $('#owPhoto');
  if (!box) return;
  let src = null; try { src = localStorage.getItem(OW_PHOTO_KEY); } catch {}
  box.innerHTML = `<h3>Photo${src ? ` <span class="ow-photo-btns"><button class="link" data-owphoto="pick">Replace</button><button class="link" data-owphoto="clear">Remove</button></span>` : ''}</h3>
    ${src ? `<div class="ow-photo-frame"><img src="${src}" alt="Your photo"></div>` : '<button class="ow-photo-drop" data-owphoto="pick">Drop a picture here, or click to pick one<small>A screenshot, your setup, a rank you are proud of</small></button>'}
    <input type="file" accept="image/*" hidden>`;
  const input = $('input[type=file]', box);
  box.onclick = (e) => {
    const b = e.target.closest('[data-owphoto]'); if (!b) return;
    if (b.dataset.owphoto === 'pick') input.click();
    else { try { localStorage.removeItem(OW_PHOTO_KEY); } catch {} owPhotoPaint(); }
  };
  input.onchange = () => input.files[0] && owPhotoSave(input.files[0]);
  box.ondragover = (e) => { e.preventDefault(); box.classList.add('drag'); };
  box.ondragleave = () => box.classList.remove('drag');
  box.ondrop = (e) => { e.preventDefault(); box.classList.remove('drag'); const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/')); if (f) owPhotoSave(f); };
}
async function owPhotoSave(file) {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    localStorage.setItem(OW_PHOTO_KEY, c.toDataURL('image/jpeg', 0.85));
  } catch { toast('Could not save that picture. Try a smaller one.'); }
  owPhotoPaint();
}

async function loadOwCareer() {
  const box = $('#owCareer');
  if (!box) return;
  const body = (html) => { const b = $('#owCareer'); if (b) b.innerHTML = `<h3>Career <small>from the public stats site</small></h3>${html}`; };
  const tag = (prefs.settings.owTag || '').trim();
  if (!tag) { body('<div class="ow-empty">Add your BattleTag in Settings → Game overlay to see your rank and top heroes here.</div>'); return; }
  if (!owProfile || Date.now() - owProfileAt > 5 * 60000) {
    try { owProfile = await window.api.owProfile(); owProfileAt = Date.now(); } catch { owProfile = { error: 'could not load' }; }
  }
  const p = owProfile;
  if (!p || p.error) { body(`<div class="ow-empty">${esc((p && p.error) || 'Not available')}</div>`); return; }
  body(`<div class="ow-career"><div class="ow-rankrow">${(p.ranks || []).map((r) => `<span class="ow-rank">${esc(r.role)} ${esc(r.division)} ${esc(r.tier)}</span>`).join('') || '<span class="ow-rank">Unranked</span>'}</div>
    <div>${esc(p.name)} · ${p.games != null ? p.games + ' games' : ''} · ${p.winrate != null ? p.winrate + '% win rate' : ''} · ${p.kda != null ? p.kda + ' KDA' : ''} · ${p.hours != null ? p.hours + 'h' : ''}</div>
    ${(p.heroes || []).map((h) => `<div class="ow-bar"><span class="ow-bar-name">${esc(OW.heroName(h.name))}</span><span class="ow-bar-track"><i class="${owCls(h.winrate)}" style="width:${h.winrate || 0}%"></i></span><span class="ow-bar-val"><b>${h.winrate}%</b> <small>${h.hours}h</small></span></div>`).join('')}</div>`);
}

// Add or remove heroes in a picker. The form keeps its list until the match is added; a history row saves at once.
async function owSetHeroes(picker, heroes) {
  const key = picker.dataset.owpick;
  heroes = [...new Set(heroes.map((h) => OW.heroName(h.trim())).filter(Boolean))].slice(0, 8);
  if (key === 'new') {
    const sel = $('[data-owf="role"]', content);
    const picked = sel && OW.HEROES[sel.value] ? sel.value : '';
    const wrong = picked ? heroes.filter((h) => OW.roleOf(h) && OW.roleOf(h) !== picked) : [];
    if (wrong.length) { toast(`${wrong.join(', ')} ${wrong.length > 1 ? 'are not' : 'is not'} ${OW.ROLES[picked]}. Pick Open queue to mix roles.`); heroes = heroes.filter((h) => !wrong.includes(h)); }
    owNewHeroes = heroes;
    picker.outerHTML = owHeroPicker('new', owNewHeroes, 'Hero (add more if you switched)');
    const role = OW.roleOfAll(owNewHeroes);
    if (sel && role && !sel.value) { sel.value = role; owLastRole = role; owRefreshHeroList(); }
    const box = $('[data-owpick="new"] input', content);
    if (box) box.focus();
    return;
  }
  const patch = { heroes };
  const role = OW.roleOfAll(heroes);
  const cur = owMatches.find((x) => x.id === key) || {};
  // open queue stays what you chose, and Stadium has no open queue to fall back on
  if (role && !(cur.role === 'open' && role !== 'open') && !(OW.modeOf(cur) === 'stadium' && role === 'open')) patch.role = role;
  await window.api.matchesUpdate(key, patch);
  const m = owMatches.find((x) => x.id === key);
  if (m) Object.assign(m, patch, { hero: heroes[0] || '' });
  renderOverwatch();
}
function owRefreshHeroList() { const dl = $('#owHeroesNew', content); if (dl) dl.innerHTML = owHeroOpts(owLastRole, owLastMode); }
const owPickedOf = (picker) => $$('.ow-hchip', picker).map((c) => c.firstChild.textContent);

// Stadium maps: the chips of the new-match form (kept until the match is added) or of one history row (saved at once)
async function owSetMaps(picker, maps) {
  const key = picker.dataset.owmappick;
  maps = [...new Set(maps.map((m) => OW.mapName(m.trim())).filter(Boolean))].slice(0, 12);
  if (key === 'new') {
    owNewMaps = maps;
    picker.outerHTML = owMapPicker('new', owNewMaps, 'Maps (one per round)');
    const box = $('[data-owmappick="new"] input', content);
    if (box) box.focus();
    return;
  }
  await window.api.matchesUpdate(key, { maps });
  const m = owMatches.find((x) => x.id === key);
  if (m) Object.assign(m, { maps, map: maps[0] || '' });
  renderOverwatch();
}

// The mode of the form changed: the roles, heroes and map box follow it
function owRefreshForm() {
  const role = $('[data-owf="role"]', content);
  if (role) role.innerHTML = owRoleOptions(owLastMode, owLastRole, 'Role');
  const field = $('[data-owmapfield]', content);
  if (field) field.outerHTML = owMapField(owLastMode);
  const picker = $('[data-owpick="new"]', content);
  if (picker) picker.outerHTML = owHeroPicker('new', owNewHeroes, 'Hero (add more if you switched)');
  owRefreshHeroList();
}
// What is typed in a picker's box: one hero, or several separated by commas
const owTyped = (input) => input.value.split(/\s*,\s*/).filter(Boolean);

function initOverwatchUi() {
  // Picking a name from the list adds it straight away; Enter or a comma adds what you typed
  content.addEventListener('input', (e) => {
    const mp = view === 'overwatch' && e.target.closest('[data-owmappick]');
    if (mp && e.target.matches('input')) {
      const v = e.target.value;
      if (v.trim().replace(/,$/, '') && (e.inputType === 'insertReplacementText' || !e.inputType || OW.mapsFor('stadium').includes(v) || /,\s*$/.test(v))) owSetMaps(mp, [...owPickedOf(mp), ...owTyped(e.target)]);
      return;
    }
    const picker = view === 'overwatch' && e.target.closest('[data-owpick]');
    if (!picker || !e.target.matches('input')) return;
    const v = e.target.value;
    if (e.inputType === 'insertReplacementText' || !e.inputType || (OW.roleOf(v) && OW.allHeroes().includes(v)) || /,\s*$/.test(v)) {
      if (v.trim().replace(/,$/, '')) owSetHeroes(picker, [...owPickedOf(picker), ...owTyped(e.target)]);
    }
  });
  content.addEventListener('keydown', (e) => {
    const mp = view === 'overwatch' && e.target.closest('[data-owmappick]');
    if (mp && e.target.matches('input')) {
      if (e.key === 'Enter' && e.target.value.trim()) { e.preventDefault(); owSetMaps(mp, [...owPickedOf(mp), ...owTyped(e.target)]); }
      if (e.key === 'Backspace' && !e.target.value) { const list = owPickedOf(mp); if (list.length) { e.preventDefault(); owSetMaps(mp, list.slice(0, -1)); } }
      return;
    }
    const picker = view === 'overwatch' && e.target.closest('[data-owpick]');
    if (!picker || !e.target.matches('input')) return;
    if (e.key === 'Enter' && e.target.value.trim()) { e.preventDefault(); owSetHeroes(picker, [...owPickedOf(picker), ...owTyped(e.target)]); }
    if (e.key === 'Backspace' && !e.target.value) { const list = owPickedOf(picker); if (list.length) { e.preventDefault(); owSetHeroes(picker, list.slice(0, -1)); } }
  });
  window.api.on('matches:updated', async () => {
    owMatches = (await window.api.matchesList()) || [];
    owLoaded = true;
    if (view === 'overwatch' && !query && !(document.activeElement && content.contains(document.activeElement) && document.activeElement.matches('input'))) renderOverwatch();
  });
  content.addEventListener('change', async (e) => {
    if (view !== 'overwatch') return;
    const t = e.target;
    if (t.matches('[data-owperiod]')) { owPeriod = t.value; return renderOverwatch(); }
    if (t.matches('[data-owrole]')) { owRole = t.value; return renderOverwatch(); }
    if (t.matches('[data-owmode]')) { owMode = t.value; return renderOverwatch(); }
    if (t.matches('[data-owf="mode"]')) {
      owLastMode = t.value;
      if (owLastMode === 'stadium' && owLastRole === 'open') owLastRole = ''; // no open queue in Stadium
      return owRefreshForm();
    }
    if (t.matches('[data-owf="role"]')) {
      // changing the form's role drops heroes from other roles (open queue keeps them all)
      owLastRole = t.value;
      if (OW.HEROES[t.value]) owNewHeroes = owNewHeroes.filter((h) => !OW.roleOf(h) || OW.roleOf(h) === t.value);
      const picker = $('[data-owpick="new"]', content);
      if (picker) picker.outerHTML = owHeroPicker('new', owNewHeroes, 'Hero (add more if you switched)');
      return owRefreshHeroList();
    }
    const mapPicker = t.closest('[data-owmappick]');
    if (mapPicker && t.matches('input') && t.value.trim()) return owSetMaps(mapPicker, [...owPickedOf(mapPicker), ...owTyped(t)]);
    const picker = t.closest('[data-owpick]');
    if (picker && t.matches('input') && t.value.trim()) return owSetHeroes(picker, [...owPickedOf(picker), ...owTyped(t)]);
    const row = t.closest('[data-owid]');
    if (row && t.dataset.owset) {
      const key = t.dataset.owset;
      const patch = { [key]: t.value };
      const m = owMatches.find((x) => x.id === row.dataset.owid);
      if (key === 'mode' && t.value === 'stadium' && m && m.role === 'open') patch.role = ''; // no open queue in Stadium
      if (key === 'map') patch.maps = [t.value];
      await window.api.matchesUpdate(row.dataset.owid, patch);
      if (m) Object.assign(m, key === 'sr' ? { sr: t.value === '' ? null : Number(t.value) } : patch);
      if (['r', 'map', 'sr', 'role', 'mode'].includes(key)) renderOverwatch();
    }
  });
  content.addEventListener('click', async (e) => {
    if (view !== 'overwatch') return;
    const un = e.target.closest('[data-owunpick]');
    if (un) { const picker = un.closest('[data-owpick]'); return owSetHeroes(picker, owPickedOf(picker).filter((h) => h !== un.dataset.owunpick)); }
    const unmap = e.target.closest('[data-owunmap]');
    if (unmap) { const mp = unmap.closest('[data-owmappick]'); return owSetMaps(mp, owPickedOf(mp).filter((m) => m !== unmap.dataset.owunmap)); }
    const res = e.target.closest('[data-owres]');
    if (res) {
      const val = (k) => ($(`[data-owf="${k}"]`, content) || {}).value || '';
      const box = $('[data-owpick="new"] input', content);
      const heroes = [...new Set([...owNewHeroes, ...(box ? owTyped(box) : []).map((h) => OW.heroName(h))])]; // a name still in the box counts too
      const mapBox = $('[data-owmappick="new"] input', content);
      const maps = owLastMode === 'stadium' ? [...new Set([...owNewMaps, ...(mapBox ? owTyped(mapBox) : []).map((m) => OW.mapName(m))])] : [val('map').trim()].filter(Boolean);
      owLastRole = val('role');
      await window.api.matchesAdd({ r: res.dataset.owres, mode: owLastMode, heroes, maps, role: owLastRole || (OW.roleOfAll(heroes) === 'open' && owLastMode === 'stadium' ? '' : OW.roleOfAll(heroes)), sr: val('sr') === '' ? null : Number(val('sr')), note: val('note').trim() });
      owNewHeroes = [];
      owNewMaps = [];
      owMatches = (await window.api.matchesList()) || [];
      renderOverwatch();
      return;
    }
    const del = e.target.closest('[data-owdel]');
    if (del) {
      await window.api.matchesDelete(del.closest('[data-owid]').dataset.owid);
      owMatches = owMatches.filter((m) => m.id !== del.closest('[data-owid]').dataset.owid);
      renderOverwatch();
    }
  });
}
