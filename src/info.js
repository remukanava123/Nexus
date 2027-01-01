// Looks up cover art, descriptions and in-game screenshots for games from public web sources.
//   Covers (official box art only, see findCover): Steam -> Microsoft Store -> Wikipedia -> Bing Images, official sites only
//   Descriptions and screenshots: Steam -> Wikipedia -> Bing Images (searched in a hidden browser window)
// Google Images isn't used: it blocks automated visitors and shows consent walls in Europe.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`timeout: ${what}`)), ms))]);
const norm = (s) => s.toLowerCase().replace(/[®™©:'’.\-–!]/g, '').replace(/\s+/g, ' ').trim();
// Names like "Honkai: Star Rail" or "Rocket League®" search better without punctuation
const searchName = (name) => name.replace(/[®™©:]/g, ' ').replace(/\s+/g, ' ').trim();
const decode = (s) => String(s || '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
  .replace(/\s+/g, ' ').trim();

async function getJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en' }, signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// True if the URL really serves an image (covers saved from a bad URL would otherwise stay blank forever)
async function verifyImage(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000) });
    return res.ok && /^image\//i.test(res.headers.get('content-type') || '');
  } catch { return false; }
}

// ---------- Steam ----------
// Same matcher as the scanner: exact name, or the same name plus up to 3 extra characters
async function findSteamId(name) {
  try {
    const data = await getJson(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(name)}&cc=US&l=english`);
    const n = norm(name);
    const found = data.items || [];
    const hit = found.find((i) => norm(i.name) === n) || found.find((i) => { const r = norm(i.name); return r.startsWith(n + ' ') && r.length - n.length <= 3; });
    return hit ? hit.id : null;
  } catch { return null; }
}

// Real image paths for many games at once. (Building the URL by hand 404s for newer games: each has a hashed folder.)
async function steamStoreArt(appids) {
  const out = {};
  const ids = [...new Set(appids)];
  for (let i = 0; i < ids.length; i += 25) {
    const chunk = ids.slice(i, i + 25);
    const input = { ids: chunk.map((appid) => ({ appid })), context: { language: 'english', country_code: 'US' }, data_request: { include_assets: true } };
    try {
      const j = await getJson(`https://api.steampowered.com/IStoreBrowseService/GetItems/v1?input_json=${encodeURIComponent(JSON.stringify(input))}`);
      for (const it of (j.response && j.response.store_items) || []) {
        const a = it.assets;
        if (!a || !a.asset_url_format) continue;
        const url = (file) => file && `https://shared.akamai.steamstatic.com/store_item_assets/${a.asset_url_format.replace('${FILENAME}', file)}`;
        out[it.appid] = { cover: url(a.library_capsule), header: url(a.header), hero: url(a.library_hero) };
      }
    } catch {}
  }
  return out;
}

async function steamDetails(appid) {
  try {
    const data = await getJson(`https://store.steampowered.com/api/appdetails?appids=${appid}&l=english`);
    const d = data[appid] && data[appid].success && data[appid].data;
    if (!d) return null;
    return {
      source: 'Steam',
      description: decode(d.short_description),
      genres: (d.genres || []).map((g) => g.description),
      developers: d.developers || [],
      publishers: d.publishers || [],
      release: d.release_date && !d.release_date.coming_soon ? d.release_date.date : null,
      website: d.website || null,
      header: d.header_image || null,
      screenshots: (d.screenshots || []).slice(0, 12).map((s) => ({ thumb: s.path_thumbnail, full: s.path_full })),
      storeUrl: `https://store.steampowered.com/app/${appid}`,
    };
  } catch { return null; }
}

// ---------- Is it the same game? ----------
// What a store adds to a name that doesn't make it another game: "Roblox - Windows", "Overwatch® PC", "Inside (video game)"
const plain = (s) => norm(String(s || '').replace(/[®™©]/g, '').replace(/\((pc|windows|video game|\d{4} video game)\)/gi, ' '))
  .replace(/\b(for )?(windows( 10| 11)?|pc)$/, '').replace(/ standard edition$/, '').trim();
const sameGame = (a, b) => !!plain(a) && plain(a) === plain(b);
// A demo, beta or editor, and the Minecraft and Roblox starters, have the art of the game itself. Other launchers are left alone:
// "Prism Launcher" has nothing to do with a game called Prism.
function namesToTry(name) {
  const short = name.replace(/[\s:–-]+(demo|beta|playtest|open beta|closed beta|preview|pre-game editor)(\s+for\s+windows)?\s*$/i, '')
    .replace(/^(minecraft|roblox)\s+(launcher|player)$/i, '$1').trim();
  return short && short !== name ? [name, short] : [name];
}

// ---------- Microsoft Store ----------
// The store's own catalogue has a tall poster for nearly every game in it. `family` is the package family name of an installed
// Store app, which says exactly which product it is; without one the name has to match.
const MS_CATALOG = 'https://displaycatalog.mp.microsoft.com/v7.0';
function msPoster(product) {
  const p = product && product.LocalizedProperties && product.LocalizedProperties[0];
  const pick = (purpose) => ((p && p.Images) || []).find((i) => i.ImagePurpose === purpose && i.Uri);
  const img = pick('Poster') || pick('BrandedKeyArt') || pick('BoxArt');
  return img ? `https:${img.Uri.replace(/^https?:/, '')}?w=600` : null;
}
async function msStoreCover(name, family) {
  const at = 'market=US&languages=en-US&fieldsTemplate=Details';
  try {
    if (family) {
      const j = await getJson(`${MS_CATALOG}/products/lookup?alternateId=PackageFamilyName&value=${encodeURIComponent(family)}&${at}`);
      return msPoster((j.Products || [])[0]);
    }
    const s = await getJson(`${MS_CATALOG}/productFamilies/autosuggest?market=US&languages=en-US&platformdependencyname=windows.desktop&productFamilyNames=Games,Apps&query=${encodeURIComponent(searchName(name))}`);
    const hit = (s.Results || []).flatMap((r) => r.Products || []).find((p) => sameGame(p.Title, name));
    if (!hit) return null;
    const j = await getJson(`${MS_CATALOG}/products?bigIds=${encodeURIComponent(hit.ProductId)}&${at}`);
    return msPoster((j.Products || [])[0]);
  } catch { return null; }
}

// ---------- Wikipedia ----------
const wikiUrl = (u) => (u.startsWith('//') ? `https:${u}` : u);

// Pictures from the article: cover art plus gameplay shots (logos, people and hardware photos are skipped)
function wikiImages(items, name) {
  const imgs = (items || []).filter((i) => i.type === 'image' && i.srcset && i.srcset.length && !/\.svg$/i.test(i.title || ''))
    .map((i) => ({
      title: i.title || '',
      caption: (i.caption && i.caption.text) || '',
      thumb: wikiUrl(i.srcset[0].src),
      full: wikiUrl(i.srcset[i.srcset.length - 1].src),
    }));
  const isCover = (i) => /cover|box.?art|poster/i.test(i.title);
  const isJunk = (i) => /gdc|award|e3|controller|crowd|convention|interview|staff|logo|icon|portrait/i.test(i.title + ' ' + i.caption);
  // Box art has a file name like "…cover…", or is named after the game and has no caption (gameplay screenshots have one)
  const fileName = (i) => norm(i.title.replace(/^File:/i, '').replace(/\.\w+$/, '').replace(/_/g, ' '));
  const cover = imgs.find((i) => isCover(i) && !isJunk(i)) || imgs.find((i) => !i.caption && !isJunk(i) && plain(fileName(i)) === plain(name));
  return {
    cover: cover ? cover.full : null,
    shots: imgs.filter((i) => i !== cover && !isJunk(i)).map(({ thumb, full }) => ({ thumb, full })),
  };
}

async function wikiInfo(name) {
  try {
    const search = await getJson(`https://en.wikipedia.org/w/rest.php/v1/search/page?q=${encodeURIComponent(name + ' video game')}&limit=3`);
    const n = norm(name);
    const page = (search.pages || []).find((p) => /game/i.test(p.description || '') && (norm(p.title).includes(n) || n.includes(norm(p.title))));
    if (!page) return null;
    const key = encodeURIComponent(page.key);
    const [s, media] = await Promise.all([
      getJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${key}`),
      getJson(`https://en.wikipedia.org/api/rest_v1/page/media-list/${key}`).catch(() => ({})),
    ]);
    if (!s.extract) return null;
    const { cover, shots } = wikiImages(media.items, name);
    return {
      source: 'Wikipedia',
      title: page.title,
      description: s.extract,
      storeUrl: s.content_urls && s.content_urls.desktop && s.content_urls.desktop.page,
      cover, // only a real cover/box-art file; the page's lead image is often a logo or a screenshot
      screenshots: shots.slice(0, 10),
    };
  } catch { return null; }
}

// ---------- Bing Images, through a hidden browser window ----------
// Plain HTTP requests get throttled or served junk; a real browser window is treated like a normal visitor.
let searchWin = null;
let idleTimer = null;
let queue = Promise.resolve();

function getSearchWindow() {
  if (searchWin && !searchWin.isDestroyed()) return searchWin;
  const { BrowserWindow } = require('electron');
  searchWin = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { partition: 'persist:imgsearch', sandbox: true, backgroundThrottling: false } });
  searchWin.webContents.setUserAgent(UA);
  searchWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  // Bing tries to start a Microsoft sign-in in the background; we never want that
  searchWin.webContents.session.webRequest.onBeforeRequest({ urls: ['*://login.live.com/*', '*://login.microsoftonline.com/*'] }, (_d, cb) => cb({ cancel: true }));
  return searchWin;
}
function dropSearchWindow() {
  clearTimeout(idleTimer);
  if (searchWin && !searchWin.isDestroyed()) searchWin.destroy();
  searchWin = null;
}
const closeWhenIdle = () => { clearTimeout(idleTimer); idleTimer = setTimeout(dropSearchWindow, 30000); };

const EXTRACT = `[...document.querySelectorAll('a.iusc')].map(a => { try { return JSON.parse(a.getAttribute('m')); } catch { return null; } })
  .filter(Boolean).map(r => ({ t: r.t || '', desc: r.desc || '', purl: r.purl || '', murl: r.murl || '', turl: r.turl || '' }))`;

// One search at a time, with a short pause between them so Bing doesn't throttle us
function runSearch(url) {
  const job = queue.then(async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const win = getSearchWindow();
        await withTimeout(win.loadURL(url), 20000, 'load');
        for (let i = 0; i < 12; i++) { // wait for the result grid to render
          if (await win.webContents.executeJavaScript(`document.querySelectorAll('a.iusc').length`)) break;
          await sleep(400);
        }
        const rows = await withTimeout(win.webContents.executeJavaScript(EXTRACT), 8000, 'read');
        closeWhenIdle();
        await sleep(900);
        if (rows.length) return rows;
      } catch { dropSearchWindow(); await sleep(1500); }
    }
    return [];
  });
  queue = job.catch(() => {});
  return job;
}

const SHAPE = { wide: '+filterui:aspect-wide', tall: '+filterui:aspect-tall', square: '+filterui:aspect-square' };
const NOT_GAMEPLAY = /wallpaper|logo|icon|cosplay|fan ?art|skin|merch|figure|plush|lego|clipart|transparent|template|poster|cover|box ?art|tier list|tutorial|guide|download|apk|mod menu|hack|cheat|reaction|meme/i;
const NOT_COVER = /wallpaper|cosplay|fan[ -]?(art|made)|custom|concept|mock-?up|\bai\b|ai[- ](art|generated)|midjourney|stable diffusion|merch|figure|plush|lego|clipart|transparent|template|gameplay|screenshot|youtube|tier list|meme|soundtrack|dlc/i;
// Where a cover found by image search may come from: stores, the companies that make the games, and the two databases that
// keep the published box art. Forums where players upload (HoYoLAB, the Steam community), fan sites, wallpaper sites, Pinterest and AI galleries are all outside this list.
const OFFICIAL = /(^|\.)(steampowered\.com|steamstatic\.com|epicgames\.com|playstation\.(com|net)|xbox\.com|microsoft\.com|nintendo\.(com|net|eu|co\.uk)|gog\.com|gog-statics\.com|ea\.com|ubisoft\.com|ubi\.com|blizzard\.com|battle\.net|activision\.com|callofduty\.com|riotgames\.com|leagueoflegends\.com|hoyoverse\.com|mihoyo\.com|kurogames\.com|kurogame\.com|rockstargames\.com|2k\.com|bethesda\.net|square-enix\.com|square-enix-games\.com|capcom\.com|konami\.(com|net)|sega\.com|bandainamcoent\.(com|eu)|minecraft\.net|mojang\.com|roblox\.com|rbxcdn\.com|mobygames\.com|igdb\.com)$/i;
const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
const isOfficial = (r) => OFFICIAL.test(hostOf(r.purl)) || OFFICIAL.test(hostOf(r.murl));

// `gameName` throws away results that aren't about the game: its words must appear in the result's title/page address
async function bingImages(query, { count = 10, gameName = '', shape = null, junk = null, accept = null } = {}) {
  const words = norm(gameName).split(' ').filter((w) => w.length > 2 && !['the', 'of', 'and', 'for', 'pre', 'game', 'editor', 'edition', 'demo'].includes(w));
  const relevant = (r) => {
    const hay = norm(`${r.t} ${r.purl}`).replace(/[/_\-]/g, ' ');
    return (!words.length || words.every((w) => hay.includes(w))) && !(junk && junk.test(r.t));
  };
  const qft = `+filterui:imagesize-large${shape ? SHAPE[shape] : ''}`;
  const url = `https://www.bing.com/images/search?q=${encodeURIComponent(query)}&qft=${encodeURIComponent(qft)}&form=IRFLTR&first=1&setlang=en-US&mkt=en-US`;
  const rows = await runSearch(url);
  const seen = new Set();
  const out = [];
  for (const r of rows) {
    if (!/^https:\/\//.test(r.murl) || !r.turl || seen.has(r.murl) || !/\.(jpe?g|png|webp)(\?|$)/i.test(r.murl) || !relevant(r) || (accept && !accept(r))) continue;
    seen.add(r.murl);
    out.push({ full: r.murl, thumb: r.turl, title: r.t });
    if (out.length >= count) break;
  }
  return out;
}

// ---------- Public API ----------
// Official box art for a game that has none, or null: then the card shows the game's own logo, which beats a wrong picture.
// The stores come first because they know which game it is; the image search is the last try and only trusts official sites.
async function findCover(name, { appid = null, family = null } = {}) {
  const good = async (url) => (url && (await verifyImage(url)) ? url : null);
  const steam = async (id) => good(((await steamStoreArt([id]))[id] || {}).cover);
  let url = (appid && (await steam(appid))) || (family && (await good(await msStoreCover(name, family))));
  if (url) return url;
  for (const n of namesToTry(name)) {
    const id = await findSteamId(n);
    url = (id && (await steam(id))) || (await good(await msStoreCover(n)));
    if (url) return url;
    const wiki = await wikiInfo(n);
    if (wiki && sameGame(wiki.title, n) && (url = await good(wiki.cover))) return url;
  }
  const name2 = namesToTry(name).pop();
  for (const p of await bingImages(`"${searchName(name2)}" official game box art`, { count: 4, gameName: name2, shape: 'tall', junk: NOT_COVER, accept: isOfficial })) {
    url = (await good(p.full)) || (await good(p.thumb));
    if (url) return url;
  }
  return null;
}

async function getGameInfo(item) {
  const steamId = item.appid || (await findSteamId(item.name));
  let info = steamId ? await steamDetails(steamId) : null;
  let shots = info ? info.screenshots.slice() : [];
  let fromWeb = false;

  // Not on Steam (or only a few official shots): Wikipedia has real gameplay captures
  if (!info || shots.length < 6) {
    const wiki = await wikiInfo(item.name);
    if (!info) info = wiki;
    if (wiki) shots = [...shots, ...wiki.screenshots];
  }
  // Then image search for actual gameplay, like searching "<game> gameplay screenshot"
  if (shots.length < 8) {
    const found = await bingImages(`${searchName(item.name)} gameplay screenshot`, { count: 12 - shots.length, gameName: item.name, shape: 'wide', junk: NOT_GAMEPLAY });
    if (found.length) { shots = [...shots, ...found]; fromWeb = true; }
  }
  info = info || { source: null, description: '' };
  return { ...info, screenshots: shots.slice(0, 12), screenshotsFromWeb: fromWeb };
}

// Logo for an app that has no usable icon of its own
async function findAppIcon(name) {
  const rows = await bingImages(`${searchName(name)} app logo icon`, { count: 4, gameName: name, shape: 'square', junk: /wallpaper|screenshot|banner|cosplay|meme/i });
  for (const r of rows) {
    if (await verifyImage(r.full)) return r.full;
    if (await verifyImage(r.thumb)) return r.thumb;
  }
  return null;
}

module.exports = { getGameInfo, findCover, findAppIcon, steamStoreArt, verifyImage, dropSearchWindow, sameGame, namesToTry, wikiImages, msPoster, isOfficial, NOT_COVER };
