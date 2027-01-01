// Finds installed games and apps on this PC.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { execFile } = require('child_process');
const { pathToFileURL } = require('url');
const { expandEnv, isExtractable } = require('./icons');

const exists = (p) => { try { return !!p && fs.existsSync(p); } catch { return false; } };
const fileUrl = (p) => pathToFileURL(p).href;
const steamCdn = (appid, file) => `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appid}/${file}`;

const SYS32 = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
const REG = path.join(SYS32, 'reg.exe');
const { POWERSHELL } = require('./ps');

function run(cmd, args) {
  return new Promise((resolve) => {
    execFile(cmd, args, { windowsHide: true, maxBuffer: 64 * 1024 * 1024, encoding: 'utf8' }, (err, stdout) => resolve(err ? '' : stdout));
  });
}

// Parses `reg query` output into { 'HKEY_...\\Key': { ValueName: 'data' } }
async function regQuery(key, recursive = false) {
  const out = await run(REG, ['query', key, ...(recursive ? ['/s'] : [])]);
  const result = {};
  let current = null;
  for (const line of out.split(/\r?\n/)) {
    if (line.startsWith('HKEY_')) { current = result[line.trim()] = {}; continue; }
    const m = current && line.match(/^\s{4}(.+?)\s{4}(REG_\w+)\s*(.*)$/);
    if (m) current[m[1]] = m[3];
  }
  return result;
}

let uninstallCache = null;
async function uninstallEntries() {
  if (uninstallCache) return uninstallCache;
  const roots = [
    'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
    'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
    'HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
  ];
  const all = await Promise.all(roots.map((r) => regQuery(r, true)));
  uninstallCache = all.flatMap((o) => Object.values(o)).filter((v) => v.DisplayName);
  return uninstallCache;
}
const cleanIconPath = (p) => (p || '').replace(/"/g, '').replace(/,\s*-?\d+$/, '').trim();

// ---------- Steam ----------
const STEAM_SKIP = /Steamworks Common|Redistributable|^Proton|Steam Linux Runtime|^SteamVR$/i;

async function scanSteam() {
  const reg = await regQuery('HKCU\\Software\\Valve\\Steam');
  const vals = Object.values(reg)[0] || {};
  const steamPath = path.normalize(vals.SteamPath || 'C:/Program Files (x86)/Steam');
  let libs = [steamPath];
  try {
    const vdf = await fsp.readFile(path.join(steamPath, 'steamapps', 'libraryfolders.vdf'), 'utf8');
    const found = [...vdf.matchAll(/"path"\s+"(.+?)"/g)].map((m) => path.normalize(m[1].replace(/\\\\/g, '\\')));
    if (found.length) libs = found;
  } catch {}

  const games = [];
  const seen = new Set();
  for (const lib of libs) {
    const dir = path.join(lib, 'steamapps');
    let files = [];
    try { files = await fsp.readdir(dir); } catch { continue; }
    for (const f of files.filter((f) => /^appmanifest_\d+\.acf$/.test(f))) {
      const acf = await fsp.readFile(path.join(dir, f), 'utf8').catch(() => '');
      const appid = (acf.match(/"appid"\s+"(\d+)"/) || [])[1];
      const name = (acf.match(/"name"\s+"(.+?)"/) || [])[1];
      const installdir = (acf.match(/"installdir"\s+"(.+?)"/) || [])[1];
      if (!appid || !name || STEAM_SKIP.test(name) || seen.has(appid)) continue;
      seen.add(appid);
      const cover = steamCover(steamPath, appid);
      games.push({
        id: `steam:${appid}`,
        type: 'game',
        source: 'steam',
        name,
        appid,
        cover: cover || steamCdn(appid, 'library_600x900.jpg'),
        coverFallback: steamCdn(appid, 'header.jpg'),
        needsArt: !cover, // the plain CDN path misses newer games, so look up the real one
        logo: steamArt(steamPath, appid, 'logo.png'), // shown when there is no cover at all

        launch: { kind: 'url', target: `steam://rungameid/${appid}` },
        location: installdir ? path.join(dir, 'common', installdir) : null,
      });
    }
  }
  return games;
}

const steamCover = (steamPath, appid) => steamArt(steamPath, appid, 'library_600x900.jpg');
function steamArt(steamPath, appid, file) {
  const cache = path.join(steamPath, 'appcache', 'librarycache');
  const candidates = [path.join(cache, appid, file), path.join(cache, `${appid}_${file}`)];
  for (const c of candidates) if (exists(c)) return fileUrl(c);
  // Newer Steam clients put art in hashed sub-folders
  try {
    for (const sub of fs.readdirSync(path.join(cache, appid))) {
      const p = path.join(cache, appid, sub, file);
      if (exists(p)) return fileUrl(p);
    }
  } catch {}
  return null;
}

// ---------- Epic ----------
// The launcher keeps its catalogue on the PC (base64 JSON), with the official poster of everything you own
async function epicPosters() {
  const out = {};
  try {
    const raw = await fsp.readFile('C:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Catalog\\catcache.bin', 'utf8');
    for (const it of JSON.parse(Buffer.from(raw, 'base64').toString('utf8'))) {
      const pic = (type) => (it.keyImages || []).find((k) => k.type === type && /^https:\/\//.test(k.url));
      const img = pic('DieselGameBoxTall') || pic('OfferImageTall');
      if (img) out[it.id] = `${img.url}?w=600&resize=1`;
    }
  } catch {} // not there, or changed: the games still show, and the cover search takes over
  return out;
}

async function scanEpic() {
  const dir = 'C:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Manifests';
  let files = [];
  try { files = (await fsp.readdir(dir)).filter((f) => f.endsWith('.item')); } catch { return []; }
  const games = [], posters = await epicPosters();
  for (const f of files) {
    let m;
    try { m = JSON.parse(await fsp.readFile(path.join(dir, f), 'utf8')); } catch { continue; }
    if (!m.DisplayName || !m.AppName || m.bIsIncompleteInstall || (m.MainGameAppName && m.MainGameAppName !== m.AppName)) continue;
    const exe = m.LaunchExecutable ? path.join(m.InstallLocation, m.LaunchExecutable) : null;
    const key = encodeURIComponent(`${m.CatalogNamespace}:${m.CatalogItemId}:${m.AppName}`);
    games.push({
      id: `epic:${m.AppName}`,
      type: 'game',
      source: 'epic',
      name: m.DisplayName,
      cover: posters[m.CatalogItemId] || null,
      iconPath: exists(exe) ? exe : null,
      launch: { kind: 'url', target: `com.epicgames.launcher://apps/${key}?action=launch&silent=true` },
      location: m.InstallLocation,
    });
  }
  return games;
}

// ---------- Battle.net ----------
// Product codes understood by `Battle.net.exe --exec="launch <code>"`
const BNET_CODES = {
  'overwatch': 'Pro', 'overwatch 2': 'Pro', 'world of warcraft': 'WoW', 'diablo iv': 'Fen', 'diablo iii': 'D3',
  'diablo ii resurrected': 'OSI', 'diablo immortal': 'ANBS', 'hearthstone': 'WTCG', 'heroes of the storm': 'Hero',
  'starcraft ii': 'S2', 'starcraft': 'S1', 'starcraft remastered': 'S1', 'warcraft iii reforged': 'W3', 'call of duty': 'AUKS',
};

async function scanBattleNet() {
  const entries = await uninstallEntries();
  const bnet = entries.find((e) => e.DisplayName === 'Battle.net');
  const bnetExe = bnet && [cleanIconPath(bnet.DisplayIcon), path.join(bnet.InstallLocation || '', 'Battle.net.exe')].find(exists);
  const games = [];
  for (const e of entries) {
    if (!/Blizzard/i.test(e.Publisher || '') || /^Battle\.net/i.test(e.DisplayName)) continue;
    const exe = cleanIconPath(e.DisplayIcon);
    const code = BNET_CODES[e.DisplayName.toLowerCase().replace(/[®™:]/g, '').trim()];
    let launch;
    // 'bnet': Nexus makes sure Battle.net is open and logged in first, because the command is ignored on a cold start
    if (code && bnetExe) launch = { kind: 'bnet', target: bnetExe, code };
    else if (exists(exe)) launch = { kind: 'exe', target: exe };
    else if (bnetExe) launch = { kind: 'exe', target: bnetExe };
    else continue;
    games.push({
      id: `bnet:${e.DisplayName}`,
      type: 'game',
      source: 'battlenet',
      name: e.DisplayName,
      iconPath: exists(exe) ? exe : null,
      launch,
      alt: bnetExe ? { label: 'Open Battle.net', launch: { kind: 'exe', target: bnetExe } } : null,
      location: e.InstallLocation || (exists(exe) ? path.dirname(exe) : null),
    });
  }
  return games;
}

// ---------- HoYoPlay ----------
const HOYO = {
  hk4e: { name: 'Genshin Impact', exe: ['GenshinImpact.exe', 'YuanShen.exe'] },
  hkrpg: { name: 'Honkai: Star Rail', exe: ['StarRail.exe'] },
  nap: { name: 'Zenless Zone Zero', exe: ['ZenlessZoneZero.exe'] },
  bh3: { name: 'Honkai Impact 3rd', exe: ['BH3.exe'] },
};

async function scanHoYo() {
  const reg = await regQuery('HKCU\\Software\\Cognosphere\\HYP\\1_0', true);
  const hyp = (await uninstallEntries()).find((e) => e.DisplayName === 'HoYoPlay');
  const hypExe = hyp && [cleanIconPath(hyp.DisplayIcon), path.join(hyp.InstallLocation || '', 'launcher.exe')].find(exists);
  const games = [];
  for (const v of Object.values(reg)) {
    if (!v.GameBiz || !v.GameInstallPath) continue;
    const info = HOYO[v.GameBiz.split('_')[0]];
    if (!info) continue;
    const exe = info.exe.map((e) => path.join(v.GameInstallPath, e)).find(exists);
    if (!exe) continue;
    games.push({
      id: `hoyo:${v.GameBiz}`,
      type: 'game',
      source: 'hoyoplay',
      name: info.name,
      icon: exists(v.GameIconPath) ? fileUrl(v.GameIconPath) : null,
      iconPath: exe,
      launch: { kind: 'exe', target: exe },
      alt: hypExe ? { label: 'Open HoYoPlay', launch: { kind: 'exe', target: hypExe } } : null,
      location: v.GameInstallPath,
    });
  }
  return games;
}

// ---------- Wuthering Waves (Kuro Games launcher) ----------
async function scanWuWa() {
  const roots = new Set();
  for (const e of await uninstallEntries()) {
    if (/Wuthering/i.test(e.DisplayName) && e.InstallLocation) roots.add(path.normalize(e.InstallLocation));
  }
  for (const d of 'CDEFGH') {
    for (const sub of ['Wuthering Waves', 'Games\\Wuthering Waves', 'Program Files\\Wuthering Waves']) roots.add(`${d}:\\${sub}`);
  }
  for (const root of roots) {
    const launcher = path.join(root, 'launcher.exe');
    const gameExe = [
      path.join(root, 'Wuthering Waves Game', 'Wuthering Waves.exe'),
      path.join(path.dirname(root), 'Wuthering Waves Game', 'Wuthering Waves.exe'),
      path.join(root, 'Wuthering Waves.exe'),
    ].find(exists);
    if (!gameExe && !exists(launcher)) continue;
    const hasLauncher = exists(launcher);
    // The game exes refuse to run without the launcher, so open the launcher and press its Start button for the user
    // (through UI Automation: the launcher is a WebView2 page whose button is named "Start"). Anything else it shows,
    // such as Update, is left alone and Nexus steps aside so the user can deal with it.
    return [{
      id: 'kuro:wuwa',
      type: 'game',
      source: 'kuro',
      name: 'Wuthering Waves',
      procNames: ['Client-Win64-Shipping.exe'], // the real game process; the launcher and the stub exe don't stay open
      autoPress: hasLauncher ? { proc: 'launcher_main', cls: 'main-action-button' } : null, // the label defaults to any launch word (Start, Play, Launch, translations)
      iconPath: gameExe || launcher,
      launch: { kind: 'exe', target: hasLauncher ? launcher : gameExe },
      alt: null,
      location: path.dirname(gameExe || launcher),
    }];
  }
  return [];
}

// ---------- EA app ----------
// The EA app keeps no readable game list, but every game it installs has an __Installer folder with installerdata.xml
// in its install directory, and most also register an uninstall entry. Both are used, de-duplicated by folder.
const EA_NOT_GAME = /^(EA app|EA Desktop|EA Core|EA Launcher|Origin|EA Anticheat|EA Javelin)\b|redistributable|visual c\+\+|directx/i;
const EA_EXE_SKIP = /unins|setup|crash|report|redist|anticheat|^eac|activation|touchup|cleanup|dxsetup|helper|^ea ?(core|desktop)/i;

function eaRoots() {
  const roots = new Set();
  const pf = [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean);
  for (const p of pf) for (const s of ['EA Games', 'Electronic Arts', 'Origin Games']) roots.add(path.join(p, s));
  for (const d of 'CDEFGH') for (const s of ['EA Games', 'Electronic Arts', 'Origin Games', 'Games\\EA Games']) roots.add(`${d}:\\${s}`);
  // A library folder picked inside the EA app is stored in the per-user ini
  const dir = path.join(process.env.LOCALAPPDATA || '', 'Electronic Arts', 'EA Desktop');
  try {
    for (const f of fs.readdirSync(dir).filter((n) => /^user_.*\.ini$/i.test(n))) {
      const m = fs.readFileSync(path.join(dir, f), 'utf8').match(/^user\.downloadinplacedir=(.+)$/im);
      if (m && m[1].trim()) roots.add(path.normalize(m[1].trim()));
    }
  } catch {}
  return [...roots].filter(exists);
}

function eaGameExe(dir, xml) {
  // The manifest lists the real launchers (for EA SPORTS FC that is the anti-cheat launcher, which a plain game exe would bypass).
  // The block with no parameters is the full game; ones with parameters are trials and the like.
  const blocks = [...xml.matchAll(/<launcher\b[^>]*>([\s\S]*?)<\/launcher>/gi)].map((m) => m[1]);
  const pick = blocks.find((b) => /<parameters\s*\/>|<parameters>\s*<\/parameters>/i.test(b)) || blocks[0] || '';
  const want = (pick.match(/<filePath>\s*(?:\[[^\]]*\])?\s*([^<]+?\.exe)\s*<\/filePath>/i) || [])[1];
  const list = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }); } catch { return []; } };
  const top = list(dir);
  if (want) {
    const rel = want.replace(/^[\\/]+/, '');
    const direct = path.join(dir, rel);
    if (exists(direct)) return direct;
    const byName = top.find((e) => e.isFile() && e.name.toLowerCase() === path.basename(rel).toLowerCase());
    if (byName) return path.join(dir, byName.name);
  }
  const size = (p) => { try { return fs.statSync(p).size; } catch { return 0; } };
  const exes = top.filter((e) => e.isFile() && /\.exe$/i.test(e.name) && !EA_EXE_SKIP.test(e.name)).map((e) => path.join(dir, e.name));
  return exes.sort((a, b) => size(b) - size(a))[0] || null;
}

async function scanEA() {
  const dirs = new Map(); // normalized folder -> { dir, name }
  const add = (dir, name) => {
    if (!dir || !exists(dir)) return;
    const key = path.normalize(dir).toLowerCase().replace(/[\\/]+$/, '');
    if (!dirs.has(key)) dirs.set(key, { dir: path.normalize(dir), name });
  };
  for (const root of eaRoots()) {
    let kids = [];
    try { kids = fs.readdirSync(root, { withFileTypes: true }); } catch {}
    for (const k of kids) if (k.isDirectory() && exists(path.join(root, k.name, '__Installer'))) add(path.join(root, k.name), k.name);
  }
  for (const e of await uninstallEntries()) {
    if (!/Electronic Arts|^EA\b|EA Swiss/i.test(e.Publisher || '') || EA_NOT_GAME.test(e.DisplayName)) continue;
    const loc = e.InstallLocation && e.InstallLocation.replace(/"/g, '');
    if (loc && exists(path.join(loc, '__Installer'))) add(loc, e.DisplayName);
  }

  const games = [];
  for (const { dir, name: folderName } of dirs.values()) {
    if (EA_NOT_GAME.test(folderName)) continue;
    let xml = '';
    try { xml = await fsp.readFile(path.join(dir, '__Installer', 'installerdata.xml'), 'utf8'); } catch {}
    const exe = eaGameExe(dir, xml);
    if (!exe) continue;
    const titleOf = (re) => (xml.match(re) || [])[1];
    const title = (titleOf(/<gameTitle\s+locale="en_US">\s*([^<]+?)\s*<\/gameTitle>/i) || titleOf(/<gameTitle[^>]*>\s*([^<]+?)\s*<\/gameTitle>/i) || folderName)
      .replace(/&amp;/g, '&').replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/[®™]/g, '');
    games.push({
      id: `ea:${path.basename(dir).toLowerCase()}`,
      type: 'game',
      source: 'ea',
      name: title,
      iconPath: exe,
      launch: { kind: 'exe', target: exe },
      location: dir,
    });
  }
  return games;
}

// ---------- Start Menu apps ----------
const DOC_TARGET = /\.(url|html?|txt|pdf|chm|ini|log|md|json|xml|rtf|cfg|docx?|xlsx?)$/i;
const APP_SKIP = /^Administrative Tools$|(Native|Cross) Tools Command Prompt|uninstall|uninst|readme|read me|help|documentation|manual|website|web site|release notes|license|support|changelog|^remove|^repair|setup$/i;
const FOLDER_SKIP = /Administrative Tools|Accessibility|System Tools|Startup/i;

async function walk(dir, out = []) {
  let entries = [];
  try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!FOLDER_SKIP.test(e.name)) await walk(p, out); }
    else if (e.name.toLowerCase().endsWith('.lnk')) out.push(p);
  }
  return out;
}

async function scanApps(shell) {
  const dirs = [
    path.join(process.env.APPDATA || '', 'Microsoft\\Windows\\Start Menu\\Programs'),
    path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft\\Windows\\Start Menu\\Programs'),
  ];
  const links = (await Promise.all(dirs.map((d) => walk(d)))).flat();
  const apps = new Map();
  for (const lnk of links) {
    const name = path.basename(lnk, '.lnk');
    if (APP_SKIP.test(name) || apps.has(name.toLowerCase())) continue;
    let link = {};
    try { link = shell.readShortcutLink(lnk); } catch {}
    const target = link.target || null;
    if (target && DOC_TARGET.test(target)) continue;
    if (target && /^[a-z]:\\/i.test(target)) {
      if (!exists(target)) continue; // leftover shortcut from an uninstalled app
      try { if (fs.statSync(target).isDirectory()) continue; } catch {} // "Open screenshots folder" style links
    }
    // Where the shortcut's icon really lives: its own icon location (any index, may use %windir%), else the program itself
    const linkIcon = expandEnv(link.icon);
    const iconSrc = isExtractable(linkIcon) && exists(linkIcon) ? { path: linkIcon, index: link.iconIndex || 0 }
      : exists(target) && isExtractable(target) ? { path: target, index: 0 } : null;
    apps.set(name.toLowerCase(), {
      id: `app:${name.toLowerCase()}`,
      type: 'app',
      source: 'app',
      name,
      iconSrc,
      iconPath: iconSrc ? iconSrc.path : lnk,
      launch: { kind: 'open', target: lnk },
      location: exists(target) ? target : lnk,
    });
  }

  // Microsoft Store / packaged apps (not in the Start Menu folders)
  const script = path.join(__dirname, 'store-apps.ps1').replace('app.asar', 'app.asar.unpacked');
  const ps = await run(POWERSHELL, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script]);
  let pkgs = [];
  try { pkgs = JSON.parse(ps.trim() || '[]'); } catch {}
  for (const p of [].concat(pkgs)) {
    if (!p || !p.Name || apps.has(p.Name.toLowerCase()) || APP_SKIP.test(p.Name)) continue;
    apps.set(p.Name.toLowerCase(), {
      id: `uwp:${p.AppID}`,
      type: 'app',
      source: 'app',
      name: p.Name,
      icon: exists(p.Logo) ? fileUrl(p.Logo) : null,
      launch: { kind: 'uwp', target: p.AppID },
      installDir: p.InstallLocation || null,
    });
  }
  return promoteGames([...apps.values()]);
}

// Games that install without a Steam/Epic entry (Roblox, the Minecraft launchers, Game Pass titles) only show up as
// Start Menu or Store apps, so they would land under Apps. These are moved to Games by name or by the Game Pass folder.
const GAME_APP = /^(minecraft(?!\s*(dungeons|legends|earth))[\w\s.-]*|roblox( player)?|lunar client|prism launcher|atlauncher|tlauncher|badlion client|multimc|curseforge)$/i;
const GAME_UWP_DIR = /[\\/]XboxGames[\\/]/i;

function promoteGames(list) {
  const hasRoblox = list.some((a) => /^roblox$/i.test(a.name));
  const out = [];
  for (const a of list) {
    if (hasRoblox && /^roblox player$/i.test(a.name)) continue; // same game, two Start Menu entries
    if (a.type === 'app' && (GAME_APP.test(a.name.trim()) || (a.installDir && GAME_UWP_DIR.test(a.installDir)))) {
      a.type = 'game';
      a.source = a.launch && a.launch.kind === 'uwp' ? 'xbox' : 'app';
      if (a.launch && a.launch.kind === 'uwp' && a.installDir) a.location = a.installDir; // lets the tracker see a Store game running
    }
    delete a.installDir;
    out.push(a);
  }
  return out;
}

// Game names already detected by a launcher scan shouldn't also appear as plain apps
async function scanAll(shell) {
  if (process.platform === 'linux') return require('./linux').scanAll();
  uninstallCache = null;
  const safe = (p) => p.catch((e) => { console.error(e); return []; });
  const [steam, epic, bnet, hoyo, wuwa, ea, apps] = await Promise.all(
    [scanSteam(), scanEpic(), scanBattleNet(), scanHoYo(), scanWuWa(), scanEA(), scanApps(shell)].map(safe));
  const games = [...steam, ...epic, ...bnet, ...hoyo, ...wuwa, ...ea];
  const gameNames = new Set(games.map((g) => norm(g.name)));
  const gameDirs = games.map((g) => g.location && g.location.toLowerCase()).filter(Boolean);
  const isGame = (a) => gameNames.has(norm(a.name)) ||
    (a.location && gameDirs.some((d) => a.location.toLowerCase().startsWith(d + path.sep)));
  return [...games, ...apps.filter((a) => !isGame(a))];
}

function norm(s) { return String(s || '').toLowerCase().replace(/[®™©:'’.\-–]/g, '').replace(/\s+/g, ' ').trim(); }

module.exports = { scanAll };
