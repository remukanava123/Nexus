// Online data for the Barça tab and the per-game news. Everything here is a free, key-less source:
// ESPN's public site API (fixtures, results, table, squad), a few RSS feeds (news), HoYoverse's launcher feed
// (HSR / Genshin / ZZZ announcements and banners) and Steam's public news API.
// Responses are cached on disk so pages open instantly and still work offline.
const fs = require('fs');
const path = require('path');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Nexus/1.0';
const BARCA_ID = '83';
const ESPN = 'https://site.api.espn.com/apis';
const COMPETITIONS = [
  { slug: 'esp.1', label: 'La Liga', short: 'LL', color: '#ee3f58' },
  { slug: 'uefa.champions', label: 'Champions League', short: 'UCL', color: '#4d7cff' },
  { slug: 'esp.copa_del_rey', label: 'Copa del Rey', short: 'CDR', color: '#e0b84a' },
  { slug: 'esp.super_cup', label: 'Supercopa', short: 'SC', color: '#34c38f' },
];
const NEWS_FEEDS = [
  { source: 'BBC Sport', url: 'https://feeds.bbci.co.uk/sport/football/teams/barcelona/rss.xml' },
  { source: 'BarcaBlog', url: 'https://barcablog.com/feed' },
  { source: 'Google News', url: 'https://news.google.com/rss/search?q=%22FC+Barcelona%22&hl=en&gl=US&ceid=US:en', splitSource: true },
  { source: 'Google News', url: 'https://news.google.com/rss/search?q=Bar%C3%A7a+Lamine+Yamal+OR+Flick&hl=en&gl=US&ceid=US:en', splitSource: true },
];

// HoYoPlay launcher feed ids (global launcher)
const HOYO = { 'hoyo:hkrpg_global': '4ziysqXOQ8', 'hoyo:hk4e_global': 'gopR6Cufr3', 'hoyo:nap_global': 'U5hbdsT9W7' };
const HOYO_LAUNCHER = 'VYTpXlbWo8';
const STEAM_APP_FOR = { 'kuro:wuwa': '3513350' }; // Wuthering Waves has a Steam news feed even when played through Kuro's launcher

let cacheFile = null;
let cache = {};
let saveTimer = null;

function init(dir) {
  cacheFile = path.join(dir, 'feed-cache.json');
  try { cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch { cache = {}; }
}

function saveSoon() {
  if (!cacheFile) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { fs.writeFileSync(cacheFile, JSON.stringify(cache)); } catch {} }, 1500);
}

async function getText(url, ms = 12000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': UA, Accept: '*/*' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } finally { clearTimeout(timer); }
}
const getJson = async (url, ms) => JSON.parse(await getText(url, ms));

// ---------- small helpers ----------
const decode = (s) => String(s || '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&');
const stripHtml = (s) => decode(s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (block, name) => { const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i')); return m ? m[1] : ''; };
const attr = (block, name, a) => { const m = block.match(new RegExp(`<${name}[^>]*\\s${a}="([^"]+)"`, 'i')); return m ? decode(m[1]) : ''; };
const normTitle = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function parseRss(xml, feed) {
  const out = [];
  for (const m of xml.matchAll(/<item\b[\s\S]*?<\/item>/gi)) {
    const b = m[0];
    let title = stripHtml(tag(b, 'title'));
    let source = feed.source;
    if (feed.splitSource) { // Google News titles end with " - Publisher"
      const i = title.lastIndexOf(' - ');
      if (i > 0) { source = title.slice(i + 3); title = title.slice(0, i); }
    }
    const link = stripHtml(tag(b, 'link')) || attr(b, 'link', 'href');
    const date = Date.parse(stripHtml(tag(b, 'pubDate')) || stripHtml(tag(b, 'dc:date')) || '');
    const body = tag(b, 'content:encoded') || tag(b, 'description');
    const imgMatch = decode(body).match(/<img[^>]+src=["']([^"']+)["']/i);
    const image = attr(b, 'media:thumbnail', 'url') || attr(b, 'media:content', 'url') || attr(b, 'enclosure', 'url') || (imgMatch ? imgMatch[1] : '');
    if (!title || !link) continue;
    out.push({
      title, url: link, date: Number.isFinite(date) ? date : 0, source, googleFeed: !!feed.splitSource,
      summary: feed.splitSource ? '' : stripHtml(tag(b, 'description')).slice(0, 220),
      image: /^https:\/\//.test(image) ? image : '',
    });
  }
  return out;
}

// ---------- Barça ----------
const scoreOf = (c) => (c.score && typeof c.score === 'object' ? c.score.displayValue : c.score) ?? '';

function normEvent(e, comp) {
  const c = e.competitions && e.competitions[0];
  if (!c) return null;
  const side = (ha) => {
    const x = c.competitors.find((k) => k.homeAway === ha);
    if (!x) return null;
    const t = x.team || {};
    return {
      id: String(t.id || ''), name: t.displayName || t.name || '?', short: t.abbreviation || (t.displayName || '?').slice(0, 3).toUpperCase(),
      logo: (t.logos && t.logos[0] && t.logos[0].href) || t.logo || '', score: scoreOf(x), winner: !!x.winner,
    };
  };
  const st = (c.status && c.status.type) || {};
  const tv = [...new Set((c.broadcasts || []).map((b) => b.media && b.media.shortName).filter(Boolean))];
  return {
    id: String(e.id), date: Date.parse(e.date), comp: comp.label, compShort: comp.short, compColor: comp.color,
    round: (e.seasonType && e.seasonType.name) || '', state: st.state || 'pre', status: st.shortDetail || st.description || '',
    clock: (c.status && c.status.displayClock) || '', home: side('home'), away: side('away'),
    venue: (c.venue && c.venue.fullName) || '', tv,
  };
}

async function fetchCompetition(comp) {
  const base = `${ESPN}/site/v2/sports/soccer/${comp.slug}/teams/${BARCA_ID}/schedule`;
  const [past, next] = await Promise.allSettled([getJson(base), getJson(`${base}?fixture=true`)]);
  const events = [];
  for (const r of [past, next]) if (r.status === 'fulfilled') for (const e of r.value.events || []) { const n = normEvent(e, comp); if (n && n.home && n.away) events.push(n); }
  return events;
}

function statMap(entry) {
  const m = {};
  for (const s of entry.stats || []) m[s.name] = s.value;
  return {
    rank: m.rank, played: m.gamesPlayed, won: m.wins, drawn: m.ties, lost: m.losses,
    gf: m.pointsFor, ga: m.pointsAgainst, gd: m.pointDifferential, points: m.points,
  };
}

async function fetchStandings(slug) {
  const j = await getJson(`${ESPN}/v2/sports/soccer/${slug}/standings`);
  const group = (j.children && j.children[0] && j.children[0].standings) || j.standings;
  const rows = ((group && group.entries) || []).map((en) => ({
    id: String(en.team.id), name: en.team.displayName, logo: (en.team.logos && en.team.logos[0] && en.team.logos[0].href) || '', ...statMap(en),
  })).filter((r) => r.rank !== undefined).sort((a, b) => a.rank - b.rank);
  return rows;
}

async function fetchRoster() {
  const j = await getJson(`${ESPN}/site/v2/sports/soccer/esp.1/teams/${BARCA_ID}/roster`);
  let list = j.athletes || [];
  if (list.length && list[0].items) list = list.flatMap((g) => g.items); // grouped by position in some responses
  return list.map((a) => ({
    name: a.displayName || a.fullName, jersey: a.jersey || '', pos: (a.position && (a.position.abbreviation || a.position.name)) || '',
    posName: (a.position && a.position.displayName) || '', age: a.age || null, country: a.citizenship || (a.flag && a.flag.alt) || '',
    photo: (a.headshot && a.headshot.href) || '', url: ((a.links || []).find((l) => (l.rel || []).includes('playercard')) || {}).href || '',
  })).filter((p) => p.name);
}

async function fetchBarcaNews() {
  const results = await Promise.allSettled(NEWS_FEEDS.map(async (f) => parseRss(await getText(f.url), f)));
  const all = [];
  for (const r of results) if (r.status === 'fulfilled') all.push(...r.value);
  try { // ESPN's league news, filtered down to Barcelona stories
    const j = await getJson(`${ESPN}/site/v2/sports/soccer/esp.1/news`);
    for (const a of j.articles || []) {
      if (!/barcelona|bar[cç]a|lamine|yamal|flick|raphinha|pedri/i.test(`${a.headline} ${a.description}`)) continue;
      const img = (a.images || []).find((i) => i.url);
      all.push({ title: a.headline, url: (a.links && a.links.web && a.links.web.href) || '', date: Date.parse(a.published), source: 'ESPN', summary: a.description || '', image: img ? img.url : '' });
    }
  } catch { /* ESPN news is a bonus */ }
  const seen = new Set();
  const onTopic = (n) => !n.googleFeed || /barcelona|bar[cç]a|blaugrana|flick|yamal|lewandowski|pedri|raphinha|gavi|camp nou|de jong|koundé|kounde|araujo|ter stegen|szczesny|fermín|fermin|olmo/i.test(n.title);
  return all.filter((n) => n.url && n.title && onTopic(n) && !seen.has(normTitle(n.title)) && seen.add(normTitle(n.title)))
    .sort((a, b) => (b.date || 0) - (a.date || 0)).slice(0, 40);
}

const BARCA_TTL = 10 * 60000;
const BARCA_LIVE_TTL = 45000;
let barcaInflight = null;

function cachedBarca() { return cache.barca ? cache.barca.data : null; }

async function getBarca(force) {
  const c = cache.barca;
  const live = c && c.data.matches.some((m) => m.state === 'in');
  const ttl = live ? BARCA_LIVE_TTL : BARCA_TTL;
  if (c && !force && Date.now() - c.t < ttl) return c.data;
  if (barcaInflight) return barcaInflight;
  barcaInflight = (async () => {
    try {
      const [comps, liga, ucl, roster, news] = await Promise.allSettled([
        Promise.all(COMPETITIONS.map((k) => fetchCompetition(k).catch(() => []))),
        fetchStandings('esp.1'), fetchStandings('uefa.champions'), fetchRoster(), fetchBarcaNews(),
      ]);
      const prev = (c && c.data) || {};
      const matches = comps.status === 'fulfilled' ? comps.value.flat() : (prev.matches || []);
      const byId = new Map();
      for (const m of matches) byId.set(m.id, m); // a match can show up in both the past and fixture lists
      const data = {
        updated: Date.now(),
        matches: [...byId.values()].sort((a, b) => a.date - b.date),
        standings: { liga: liga.status === 'fulfilled' ? liga.value : prev.standings && prev.standings.liga || [], ucl: ucl.status === 'fulfilled' ? ucl.value : prev.standings && prev.standings.ucl || [] },
        roster: roster.status === 'fulfilled' && roster.value.length ? roster.value : prev.roster || [],
        news: news.status === 'fulfilled' && news.value.length ? news.value : prev.news || [],
        competitions: COMPETITIONS.map(({ label, short, color }) => ({ label, short, color })),
      };
      if (!data.matches.length && !data.news.length && !data.roster.length) throw new Error('offline');
      cache.barca = { t: Date.now(), data };
      saveSoon();
      return data;
    } finally { barcaInflight = null; }
  })();
  return barcaInflight;
}

// Today's live scoreboards for Barça's competitions, for the rival alerts. Not cached: it is only polled while it matters.
async function getScoreboards() {
  const lists = await Promise.allSettled(COMPETITIONS.map(async (comp) => ((await getJson(`${ESPN}/site/v2/sports/soccer/${comp.slug}/scoreboard`)).events || []).map((e) => normEvent(e, comp))));
  return lists.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])).filter((m) => m && m.home && m.away);
}

// ---------- Deals ----------
// Free-to-keep games (GamerPower follows Epic, Steam, GOG and the rest), Steam's and GOG's current sales, and games
// picked for you: Steam searches on the tags of the games you play most.
const CC = 'fi'; // shortcut: prices are for Finland (euros), where the user is; make it a setting if that ever changes
const STEAM = 'https://store.steampowered.com';
const euros = (cents) => new Intl.NumberFormat('fi-FI', { style: 'currency', currency: 'EUR' }).format(cents / 100);
const steamImg = (id) => `https://cdn.akamai.steamstatic.com/steam/apps/${id}/header.jpg`;
const DEALS_TTL = 3 * 3600000;
const MAJOR = /steam|epic|gog|ubisoft|ea app|origin|battle\.net|prime|xbox/i; // GamerPower also lists many small DRM-free key sites

async function freeGames() {
  const list = await getJson('https://www.gamerpower.com/api/giveaways?type=game&platform=pc&sort-by=popularity');
  return list.filter((g) => MAJOR.test(g.platforms)).map((g) => ({
    id: `gp${g.id}`, title: g.title.replace(/\s*\((?:[^)]*)\)\s*Giveaway$|\s+Giveaway$/i, ''), url: g.open_giveaway_url, image: g.thumbnail || g.image,
    store: g.platforms.split(', ').filter((p) => p !== 'PC').join(' · '), worth: g.worth !== 'N/A' ? g.worth : '',
    ends: g.end_date && g.end_date !== 'N/A' ? Date.parse(g.end_date.replace(' ', 'T')) || 0 : 0,
  }));
}

async function steamSales() {
  const j = await getJson(`${STEAM}/api/featuredcategories?cc=${CC}&l=english`);
  return ((j.specials && j.specials.items) || []).filter((x) => x.discounted).map((x) => ({
    id: `s${x.id}`, title: x.name, url: `${STEAM}/app/${x.id}`, image: x.header_image || steamImg(x.id), store: 'Steam',
    price: euros(x.final_price), was: euros(x.original_price), discount: x.discount_percent, ends: (x.discount_expiration || 0) * 1000,
  }));
}

async function gogSales() {
  const j = await getJson(`https://catalog.gog.com/v1/catalog?limit=12&order=desc:trending&discounted=eq:true&countryCode=FI&currencyCode=EUR&locale=en-US`);
  return (j.products || []).map((p) => ({
    id: `g${p.id}`, title: p.title, url: p.storeLink, image: p.coverHorizontal, store: 'GOG',
    price: p.price && p.price.final, was: p.price && p.price.base, discount: p.price ? Math.abs(parseInt(p.price.discount, 10)) || 0 : 0, ends: 0,
  }));
}

const cachedDeals = () => (cache.deals ? cache.deals.data : null);

async function getDeals(force) {
  const c = cache.deals;
  if (c && !force && Date.now() - c.t < DEALS_TTL) return c.data;
  const [free, steam, gog] = await Promise.allSettled([freeGames(), steamSales(), gogSales()]);
  const prev = (c && c.data) || {};
  const keep = (r, k) => (r.status === 'fulfilled' && r.value.length ? r.value : prev[k] || []); // one source down keeps its last list
  const data = { updated: Date.now(), free: keep(free, 'free'), steam: keep(steam, 'steam'), gog: keep(gog, 'gog') };
  if (!data.free.length && !data.steam.length && !data.gog.length) throw new Error('offline');
  cache.deals = { t: Date.now(), data };
  saveSoon();
  return data;
}

// Tags that say little about what kind of game it is
const VAGUE_TAGS = new Set(['Free to Play', 'Singleplayer', 'Multiplayer', 'Indie', 'Early Access', 'Nudity', 'Sexual Content', 'Mature', 'Great Soundtrack',
  'Atmospheric', 'Co-op', 'Online Co-Op', 'PvP', 'PvE', 'Massively Multiplayer', 'Controller', 'Funny', 'Classic', 'Beautiful', 'Masterpiece', 'Addictive', 'Violent', 'Gore', 'Difficult', 'Casual']);
const PRICE_BANDS = { free: ['maxprice=free', 0, 0], u5: ['maxprice=5', 1, 500], u10: ['maxprice=10', 501, 1000], u20: ['maxprice=20', 1001, 2000] }; // [search, min cents, max cents]
const normName = (s) => String(s || '').toLowerCase().replace(/[™®©:'’.\-–]/g, ' ').replace(/\s+/g, ' ').trim();

// Remembered on disk: a game's Steam id (found by name for games from other launchers) and its tags rarely change
async function steamIdFor(g) {
  if (/^steam:\d+$/.test(g.id)) return g.id.slice(6);
  if (STEAM_APP_FOR[g.id]) return STEAM_APP_FOR[g.id];
  const ids = (cache.steamIds = cache.steamIds || {});
  if (!(g.name in ids)) {
    const j = await getJson(`${STEAM}/api/storesearch/?term=${encodeURIComponent(g.name)}&cc=${CC}&l=english`);
    const hit = (j.items || []).find((x) => normName(x.name) === normName(g.name)); // only an exact name: a near miss would skew the tags
    ids[g.name] = hit ? String(hit.id) : '';
  }
  return ids[g.name];
}
async function tagsOf(appid) {
  const t = (cache.tags = cache.tags || {});
  if (!t[appid] || Date.now() - t[appid].t > 30 * 86400000) {
    const html = await getText(`${STEAM}/apphover/${appid}?l=english`);
    t[appid] = { t: Date.now(), tags: [...html.matchAll(/class="app_tag">([^<]+)/g)].map((m) => decode(m[1]).trim()) };
  }
  return t[appid].tags;
}
async function tagIds() {
  if (!cache.tagIds || Date.now() - cache.tagIds.t > 30 * 86400000) {
    const list = await getJson(`${STEAM}/tagdata/populartags/english`);
    cache.tagIds = { t: Date.now(), map: Object.fromEntries(list.map((x) => [x.name, x.tagid])) };
  }
  return cache.tagIds.map;
}

// One row of Steam's search results (HTML): id, name, price in cents, discount, review share and count
function parseSearchRow(h) {
  const id = (h.match(/data-ds-appid="(\d+)"/) || [])[1];
  const title = (h.match(/class="title">([^<]+)/) || [])[1];
  if (!id || !title) return null;
  const rev = decode((h.match(/data-tooltip-html="([^"]+)"/) || [])[1] || '').match(/(\d+)% of the ([\d,]+) user reviews/);
  return {
    appid: id, title: decode(title), cents: Number((h.match(/data-price-final="(\d+)"/) || [])[1] || 0), discount: Math.abs(parseInt((h.match(/class="discount_pct">([^<]+)/) || [])[1], 10)) || 0,
    pct: rev ? Number(rev[1]) : 0, reviews: rev ? Number(rev[2].replace(/,/g, '')) : 0,
    thumb: decode((h.match(/<img src="([^"]+)"/) || [])[1] || ''), // small, but always there (newer games keep pictures in per-picture folders)
  };
}

// The tag profile of what you play (each game counts by its share of your hours, its first tags most), then Steam's
// best-reviewed games in the price band for your top tags. A game found under several of your tags ranks higher.
// played: [{ id, name, secs }], most played first. owned: { appids: Set, names: Set } of everything in the library.
async function getPicks(played, band, owned) {
  const [q, min, max] = PRICE_BANDS[band] || PRICE_BANDS.u10;
  const total = played.reduce((s, g) => s + g.secs, 0) || 1;
  const weight = {}, mainGame = {}; // mainGame: the game that gave a tag most of its weight
  await Promise.all(played.map(async (g) => {
    let tags = [];
    try { const id = await steamIdFor(g); if (id) tags = await tagsOf(id); } catch { return; }
    tags.filter((t) => !VAGUE_TAGS.has(t)).slice(0, 6).forEach((t, i) => {
      const w = (g.secs / total) / (1 + i * 0.4);
      if (!mainGame[t] || w > mainGame[t].w) mainGame[t] = { id: g.id, w };
      weight[t] = (weight[t] || 0) + w;
    });
  }));
  const ids = await tagIds();
  // At most two tags from any one game, so one game with lots of hours can't fill the whole list
  const perGame = {};
  const top = Object.entries(weight).filter(([t]) => ids[t]).sort((a, b) => b[1] - a[1])
    .filter(([t]) => (perGame[mainGame[t].id] = (perGame[mainGame[t].id] || 0) + 1) <= 2).slice(0, 4);
  const found = new Map();
  await Promise.all(top.map(async ([tag, w]) => {
    const key = `${ids[tag]}|${band}`;
    const s = (cache.search = cache.search || {});
    if (!s[key] || Date.now() - s[key].t > 86400000) {
      try {
        const j = await getJson(`${STEAM}/search/results/?query&start=0&count=100&tags=${ids[tag]}&${q}&category1=998&sort_by=Reviews_DESC&cc=${CC}&l=english&infinite=1&json=1`);
        s[key] = { t: Date.now(), rows: j.results_html.split('<a href=').slice(1).map(parseSearchRow).filter(Boolean) };
      } catch { if (!s[key]) return; } // offline: an older list is still better than nothing
    }
    for (const r of s[key].rows) {
      if (r.cents < min || r.cents > max || owned.appids.has(r.appid) || owned.names.has(normName(r.title)) || r.reviews < 1000) continue;
      const f = found.get(r.appid) || { ...r, because: [], score: 0 };
      f.because.push(tag);
      f.score += w * (r.pct / 100) ** 2 * Math.log10(r.reviews);
      found.set(r.appid, f);
    }
  }));
  saveSoon();
  const items = [...found.values()].sort((a, b) => b.score - a.score).slice(0, 24).map((r) => ({
    id: `s${r.appid}`, title: r.title, url: `${STEAM}/app/${r.appid}`, image: steamImg(r.appid), fallback: r.thumb, store: 'Steam',
    price: r.cents ? euros(r.cents) : 'Free', discount: r.discount, pct: r.pct, reviews: r.reviews, because: r.because,
  }));
  return { tags: top.map(([t]) => t), items };
}

// ---------- Game news ----------
const UPDATE_RE = /\b(update|patch|hotfix|hot fix|version|changelog|release notes|maintenance|v?\d+\.\d+(\.\d+)?)\b/i;

async function steamNews(appid) {
  const j = await getJson(`https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=${appid}&count=8&maxlength=420`);
  return ((j.appnews && j.appnews.newsitems) || []).map((n) => ({
    id: `s${n.gid}`, title: stripHtml(n.title), url: n.url, date: (n.date || 0) * 1000, label: n.feedlabel || 'Steam',
    text: stripHtml(String(n.contents || '').replace(/\{STEAM_CLAN_IMAGE\}\S*/g, '').replace(/\[[^\]]*\]/g, ' ')).slice(0, 260),
    isUpdate: UPDATE_RE.test(n.title),
  }));
}

async function hoyoNews(gameId) {
  const j = await getJson(`https://sg-hyp-api.hoyoverse.com/hyp/hyp-connect/api/getGameContent?launcher_id=${HOYO_LAUNCHER}&game_id=${gameId}&language=en-us`);
  const content = (j.data && j.data.content) || {};
  const typeLabel = { POST_TYPE_ANNOUNCE: 'Announcement', POST_TYPE_ACTIVITY: 'Event', POST_TYPE_INFO: 'News' };
  const items = (content.posts || []).map((p, i) => ({
    id: `h${normTitle(p.title).slice(0, 60)}`, title: stripHtml(p.title), url: p.link, date: 0, order: i, label: typeLabel[p.type] || 'News', text: '',
    isUpdate: /update|version|maintenance/i.test(p.title) && !/preview|trailer/i.test(p.title),
  }));
  const versions = items.map((p) => (p.title.match(/Version\s+(\d+\.\d+)/i) || [])[1]).filter(Boolean);
  const banners = (content.banners || []).map((b) => ({ image: b.image && b.image.url, url: b.image && b.image.link })).filter((b) => b.image);
  return { items, banners, version: versions[0] || '' };
}

const NEWS_TTL = 30 * 60000;

// `games`: [{ id, name }]. Returns { updated, byGame: { id: { items, banners, version } } }
async function getGameNews(games, force) {
  cache.news = cache.news || { t: 0, byGame: {} };
  const out = cache.news.byGame;
  const jobs = [];
  for (const g of games) {
    const hoyo = HOYO[g.id];
    const appid = STEAM_APP_FOR[g.id] || (g.id.startsWith('steam:') ? g.id.slice(6) : null);
    if (!hoyo && !appid) continue;
    const fresh = out[g.id] && Date.now() - out[g.id].t < NEWS_TTL;
    if (fresh && !force) continue;
    jobs.push(async () => {
      try {
        const data = hoyo ? await hoyoNews(hoyo) : { items: await steamNews(appid), banners: [], version: '' };
        out[g.id] = { t: Date.now(), ...data };
      } catch { /* keep whatever we had */ }
    });
  }
  // a few at a time, so a big Steam library does not fire dozens of requests at once (each batch starts only when the last is done)
  for (let i = 0; i < jobs.length; i += 6) await Promise.all(jobs.slice(i, i + 6).map((run) => run()));
  cache.news.t = Date.now();
  saveSoon();
  const byGame = {};
  for (const g of games) if (out[g.id]) byGame[g.id] = out[g.id];
  return { updated: cache.news.t, byGame };
}

const cachedNews = () => (cache.news ? cache.news.byGame : {});

module.exports = { init, getBarca, cachedBarca, getScoreboards, getDeals, cachedDeals, getPicks, normName, getGameNews, cachedNews, COMPETITIONS, BARCA_ID };
