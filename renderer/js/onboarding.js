// The welcome guide (first run) and the setup tour with "What's new" (once after an update).
const onboard = document.getElementById('onboard');
let onboardStep = 0;

const closeOnboard = () => { onboard.hidden = true; onboard.innerHTML = ''; };
const toggleHtml = (key, label, desc) => `<div class="ob-row"><div><b>${esc(label)}</b><small>${esc(desc)}</small></div><button class="switch${prefs.settings[key] ? ' on' : ''}" role="switch" aria-checked="${!!prefs.settings[key]}" data-ob-set="${key}"></button></div>`;

function welcomeStep() {
  const games = items.filter((i) => i.type === 'game');
  const apps = items.filter((i) => i.type === 'app');
  const bySource = {};
  for (const g of games) bySource[g.source] = (bySource[g.source] || 0) + 1;
  const dots = [0, 1, 2].map((i) => `<i class="${i === onboardStep ? 'on' : ''}"></i>`).join('');
  let body = '';
  if (onboardStep === 0) {
    body = `<div class="ob-hero">👋</div><h1>Welcome to Nexus</h1>
      <p class="ob-lead">All your games, apps and websites in one place.</p>
      <div class="ob-found"><b>${games.length}</b> games and <b>${apps.length}</b> apps found on this PC</div>
      <div class="ob-chips">${Object.entries(bySource).sort((a, b) => b[1] - a[1]).map(([s, n]) => `<span style="--c:var(--${s})"><i></i>${esc(SOURCES[s] || s)} · ${n}</span>`).join('')}</div>
      <p class="ob-small">Missing something? Nexus looks again every time it opens, and Settings has a Rescan button.</p>`;
  } else if (onboardStep === 1) {
    const hasOw = games.some((g) => /overwatch/i.test(g.name));
    body = `<h1>Make it yours</h1><p class="ob-lead">You can change all of this later in Settings.</p>
      <div class="theme-grid ob-themes">${Object.entries(THEMES).map(([k, t]) => `<button class="theme-swatch${k === prefs.settings.theme ? ' active' : ''}" data-ob-theme="${k}" style="--a:${t.bg};--b:${t.s1};--c:${t.s3}"><i></i><span>${t.label}</span></button>`).join('')}</div>
      ${toggleHtml('trackPlaytime', 'Count my playtime', 'Nexus notices when a game is running and keeps the hours')}
      ${toggleHtml('lifetimeHours', 'Show hours I played before Nexus', 'Read from Steam on this PC. Other launchers don’t share theirs, but you can type a number in on a game’s page')}
      ${toggleHtml('startWithWindows', 'Start when I sign in', 'So playtime counts from the start. Opens in a normal window; Settings can start it hidden in the tray instead')}
      ${toggleHtml('checkUpdates', 'Tell me when a new version is out', 'Checks GitHub now and then. Nothing is installed without you')}
      ${hasOw ? `<div class="ob-row"><div><b>Your Overwatch BattleTag</b><small>Optional. Loads your career hours and stats (profile must be public)</small></div><input class="text-in" id="obTag" placeholder="Name#1234" value="${esc(prefs.settings.owTag || '')}" spellcheck="false" style="width:170px"></div>` : ''}`;
  } else {
    body = `<div class="ob-hero">🚀</div><h1>You’re all set</h1>
      <div class="ob-tips">
        <div><kbd>${esc(prettyAccel(prefs.settings.hotkey))}</kbd> shows or hides Nexus from anywhere</div>
        <div><kbd>Ctrl</kbd> + <kbd>R</kbd> picks a game for you when you can’t decide</div>
        <div><kbd>F11</kbd> opens big-screen mode for a controller</div>
        <div>Just start typing to search</div>
        <div>Open a game’s page to see its hours, achievements and news</div>
      </div>
      <p class="ob-small" style="margin-top:18px">Nexus was made by Claude, an AI assistant from Anthropic.</p>`;
  }
  onboard.innerHTML = `<div class="ob-card">
    <div class="ob-body">${body}</div>
    <div class="ob-foot"><button class="link-btn" data-ob="skip">${onboardStep === 2 ? '' : 'Skip'}</button><div class="ob-dots">${dots}</div>
      <div>${onboardStep > 0 ? '<button class="btn" data-ob="back">Back</button> ' : ''}<button class="play-btn small" data-ob="next">${onboardStep === 2 ? 'Open Nexus' : 'Next'}</button></div></div></div>`;
}

async function finishWelcome() {
  const tag = document.getElementById('obTag');
  if (tag && tag.value.trim() !== (prefs.settings.owTag || '')) await saveSetting('owTag', tag.value.trim());
  await saveSetting('welcomeDone', true);
  await saveSetting('wallAsked', true); // a new install meets the wallpaper from the start; no need to ask
  closeOnboard();
  window.api.whatsNewSeen(); // a fresh install has nothing new to read
}

onboard.addEventListener('click', async (e) => {
  if (setup) return setupClick(e);
  const step = e.target.closest('[data-ob]');
  const sw = e.target.closest('[data-ob-set]');
  const theme = e.target.closest('[data-ob-theme]');
  if (sw) { await saveSetting(sw.dataset.obSet, !prefs.settings[sw.dataset.obSet]); sw.classList.toggle('on', prefs.settings[sw.dataset.obSet]); sw.setAttribute('aria-checked', String(!!prefs.settings[sw.dataset.obSet])); return; }
  if (theme) { await saveSetting('theme', theme.dataset.obTheme); const tag = document.getElementById('obTag'); const v = tag && tag.value; welcomeStep(); if (v) document.getElementById('obTag').value = v; return; }
  if (!step) return;
  const act = step.dataset.ob;
  if (act === 'skip') return finishWelcome();
  if (act === 'back') { onboardStep -= 1; return welcomeStep(); }
  if (act === 'next') {
    if (onboardStep === 2) return finishWelcome();
    const tag = document.getElementById('obTag');
    if (tag && tag.value.trim() !== (prefs.settings.owTag || '')) await saveSetting('owTag', tag.value.trim());
    onboardStep += 1;
    welcomeStep();
  }
});

function showWelcome() {
  onboardStep = 0;
  onboard.hidden = false;
  welcomeStep();
}

// ---------- The tour after an update: what's new, two pages of choices, done ----------
// What it says about a version comes from shared/release-notes.js. Every switch is an ordinary setting and saves at once,
// so skipping halfway keeps what you chose.
const SETUP_STEPS = 4, SKIP_AFTER = 5; // seconds before Skip can be pressed
let setup = null; // { n: the notes, step, wait: seconds left, timer }

function setupStep(focus) {
  const { n, step } = setup, s = prefs.settings;
  let body;
  if (step === 0) {
    body = `<small class="ob-ver">Nexus ${esc(n.version)}${n.from ? ` · updated from ${esc(n.from)}` : ''}</small><h1 id="setupTitle">${esc(n.title || 'Welcome back')}</h1>
      ${n.items ? `<div class="ob-news">${n.items.map(([icon, title, text]) => `<div><span>${icon}</span><div><b>${esc(title)}</b><small>${esc(text)}</small></div></div>`).join('')}</div>` : '<p class="ob-lead">Nexus was updated. Small fixes this time, nothing you need to learn.</p>'}
      <p class="ob-small" style="margin-top:18px"><button class="link-btn" style="margin:0" data-su="releases">All releases ↗</button></p>`;
  } else if (step === 1) {
    body = `<h1 id="setupTitle">Starting up, and in your games</h1><p class="ob-lead">This is how it is set now. Change what you like.</p>
      ${toggleHtml('startWithWindows', 'Start when I sign in', 'Always in a normal window, never fullscreen')}
      ${s.startWithWindows ? toggleHtml('startInTray', 'Start hidden in the tray', 'No window until you click the tray icon') : ''}
      ${toggleHtml('overlay', 'Game overlay', 'A small panel over the games you pick')}
      ${s.overlay ? toggleHtml('overlayPc', 'PC usage in the overlay', 'Processor, graphics card and memory') + toggleHtml('overlayBattery', 'Device batteries in the overlay', 'Controllers, headsets and mice that tell this PC their battery') : ''}`;
  } else if (step === 2) {
    const adv = s.settingsView === 'advanced';
    body = `<h1 id="setupTitle">How much do you want to see?</h1><p class="ob-lead">You can switch any time at the top of Settings.</p>
      <div class="ob-picks"><button class="ob-pick${adv ? '' : ' on'}" aria-pressed="${!adv}" data-su-view="basic"><b>Basic settings</b><small>The everyday options</small></button>
        <button class="ob-pick${adv ? ' on' : ''}" aria-pressed="${adv}" data-su-view="advanced"><b>Advanced settings</b><small>The same, plus every other option</small></button></div>
      ${toggleHtml('customUi', 'Customise the layout', 'Adds an arrows button to the sidebar. Press it on any page to move, resize, remove or add blocks')}`;
  } else {
    const row = (label, value) => `<div class="ob-row"><b>${label}</b><small>${value}</small></div>`;
    body = `<h1 id="setupTitle">All set</h1><p class="ob-lead">This is what you have now.</p>
      ${row('When you sign in', !s.startWithWindows ? 'Nexus stays closed' : s.startInTray ? 'Starts hidden in the tray' : 'Opens in a normal window')}
      ${row('Game overlay', !s.overlay ? 'Off' : ['On', s.overlayPc && 'PC usage', s.overlayBattery && 'device batteries'].filter(Boolean).join(', '))}
      ${row('Settings', s.settingsView === 'advanced' ? 'Advanced' : 'Basic')}
      ${row('Your own layout', s.customUi ? 'On: use the arrows button in the sidebar' : 'Off')}
      <p class="ob-small" style="margin-top:18px">You can see this again from Settings → Data & maintenance.</p>`;
  }
  const last = step === SETUP_STEPS - 1;
  onboard.innerHTML = `<div class="ob-card wide" role="dialog" aria-modal="true" aria-labelledby="setupTitle">
    <div class="ob-body">${body}</div>
    <div class="ob-foot"><button class="link-btn" data-su="skip"></button><div class="ob-dots">${Array.from({ length: SETUP_STEPS }, (_x, i) => `<i class="${i === step ? 'on' : ''}"></i>`).join('')}</div>
      <div>${step ? '<button class="btn" data-su="back">Back</button> ' : ''}<button class="play-btn small" data-su="${last ? 'finish' : 'next'}">${last ? 'Finish' : 'Next'}</button></div></div></div>`;
  setupSkip();
  ((focus && $(focus, onboard)) || $('.play-btn', onboard)).focus();
}
function setupSkip() {
  const b = $('[data-su="skip"]', onboard);
  b.disabled = setup.wait > 0;
  b.textContent = setup.wait > 0 ? `Skip (${setup.wait}s)` : 'Skip';
}
function setupDone() {
  clearInterval(setup.timer);
  setup = null;
  closeOnboard();
  window.api.whatsNewSeen(); // not again until the next version
  render();
  askWallpaper();
}
async function setupClick(e) {
  const sw = e.target.closest('[data-ob-set]'), pick = e.target.closest('[data-su-view]'), b = e.target.closest('[data-su]');
  if (sw || pick) {
    if (sw) await saveSetting(sw.dataset.obSet, !prefs.settings[sw.dataset.obSet]); else await saveSetting('settingsView', pick.dataset.suView);
    if (setup) setupStep(sw ? `[data-ob-set="${sw.dataset.obSet}"]` : `[data-su-view="${pick.dataset.suView}"]`);
    return;
  }
  const act = b && b.dataset.su;
  if (act === 'releases') window.api.openExternal('https://github.com/remukanava123/Nexus/releases');
  else if (act === 'skip' || act === 'finish') setupDone();
  else if (act) { setup.step += act === 'back' ? -1 : 1; setupStep(); }
}
function showSetup(n) {
  if (setup) clearInterval(setup.timer);
  setup = { n, step: 0, wait: SKIP_AFTER, timer: setInterval(() => { setup.wait -= 1; if (setup.wait <= 0) clearInterval(setup.timer); setupSkip(); }, 1000) };
  onboard.hidden = false;
  setupStep();
}
// Keys belong to the tour while it is open: Esc is Skip (it would hide Nexus otherwise), and typing doesn't start a search
window.addEventListener('keydown', (e) => {
  if (!setup) return;
  e.stopPropagation();
  if (e.key === 'Escape') { e.preventDefault(); if (setup.wait <= 0) setupDone(); }
  if (e.key === 'Tab') { // stay inside the card
    const f = $$('button:not(:disabled)', onboard), i = f.indexOf(document.activeElement);
    e.preventDefault();
    f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  }
}, true);

// Called once the library is on screen
async function startOnboarding() {
  if (!prefs.settings.welcomeDone) return showWelcome();
  const n = await window.api.whatsNew().catch(() => null);
  if (n) showSetup(n);
  else askWallpaper();
}

// Once, after the update that brought the wallpaper: it is already on behind the card, so the choice is to keep it or not,
// and the card says where to change it later.
function askWallpaper() {
  if (prefs.settings.wallAsked || prefs.settings.layout === 'classic') return;
  onboard.hidden = false;
  onboard.innerHTML = `<div class="ob-card">
    <div class="ob-body"><div class="ob-hero">🖼️</div><h1>Try the new wallpaper?</h1>
      <p class="ob-lead">The art of the game you played last now sits behind Nexus, fades to whichever game you point at, and lights up the buttons in that game’s colours.</p>
      <p class="ob-small">It’s on now, and you’ll see it as soon as you close this. Change your mind any time with the 🖼️ button on the Home banner, or in Settings → Appearance → Wallpaper.</p></div>
    <div class="ob-foot"><button class="link-btn" data-wall-ans="off">Turn it off</button><div></div><button class="play-btn small" data-wall-ans="on">Keep it</button></div></div>`;
  const onClick = async (e) => {
    const b = e.target.closest('[data-wall-ans]');
    if (!b) return;
    onboard.removeEventListener('click', onClick);
    await saveSetting('wallAsked', true);
    if (b.dataset.wallAns === 'off') await saveSetting('wallpaper', false);
    closeOnboard();
    if (showing('home')) render();
  };
  onboard.addEventListener('click', onClick);
}

onboard.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !onboard.hidden && !prefs.settings.welcomeDone) e.stopPropagation(); });

// ---------- "Update available" banner on the Home page ----------
// state: null (nothing new), or { version, url, canInstall, phase: 'idle' | 'downloading' | 'installing' | 'error', pct, error }
let updateState = null;

function updateBannerHtml() {
  const u = updateState;
  if (!u) return '';
  let right;
  if (u.phase === 'downloading') right = `<div class="ub-prog"><div class="ub-bar"><span style="width:${u.pct || 0}%"></span></div><small>Downloading… ${u.pct || 0}%</small></div>`;
  else if (u.phase === 'installing') right = '<small>Installing. Nexus will close and open again by itself…</small>';
  else right = `<button class="play-btn small" data-update-now>${u.canInstall ? 'Update now' : 'Open download page'}</button>`;
  const sub = u.phase === 'error' ? `<span class="ub-err">${esc(u.error)}</span>` : u.canInstall ? 'Nexus downloads the installer, runs it, and opens again. Your library and settings stay.' : 'Download the installer from the release page.';
  return `<div class="update-banner" id="updateBanner"><div class="ub-icon">⬆️</div><div class="ub-text"><b>Update available · Nexus ${esc(u.version)}</b><small>${sub}</small></div><div class="ub-act">${right}</div></div>`;
}

window.api.on('update:available', (info) => {
  updateState = info ? { ...info, phase: 'idle' } : null;
  if (showing('home')) render();
});
window.api.on('update:progress', (pct) => {
  if (!updateState) return;
  updateState.phase = 'downloading'; updateState.pct = pct;
  const el = document.getElementById('updateBanner');
  if (el) el.outerHTML = updateBannerHtml();
});
window.api.updateStatus().then((info) => { if (info) { updateState = { ...info, phase: 'idle' }; if (showing('home')) render(); } }).catch(() => {});

document.getElementById('content').addEventListener('click', async (e) => {
  if (!e.target.closest('[data-update-now]') || !updateState) return;
  if (!updateState.canInstall) { window.api.openExternal(updateState.url); return; }
  updateState.phase = 'downloading'; updateState.pct = 0;
  document.getElementById('updateBanner').outerHTML = updateBannerHtml();
  const r = await window.api.installUpdate();
  if (r.ok) updateState.phase = 'installing';
  else { updateState.phase = 'error'; updateState.error = r.error || 'The update failed'; }
  const el = document.getElementById('updateBanner');
  if (el) el.outerHTML = updateBannerHtml();
});
