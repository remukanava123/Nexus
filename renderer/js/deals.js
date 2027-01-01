// Deals page: games free to keep right now, Steam and GOG sales, and games picked from the tags of what you play most.
// The data comes from the main process (src/feeds.js), which caches it for a few hours.
let dealsData = null, dealsLoading = false, dealPicks = {}, dealPicksLoading = '';
const DEAL_BANDS = [['free', 'Free'], ['u5', 'Under 5 €'], ['u10', '5–10 €'], ['u20', '10–20 €']];

async function loadDeals(force) {
  dealsLoading = true;
  try { dealsData = (await window.api.getDeals(force)) || dealsData; } catch { /* keep what we had */ }
  dealsLoading = false;
  if (showing('deals')) render();
}

// The games you have played most (real hours, so the "Hours to show" setting doesn't change the picks)
function dealsPlayed() {
  return items.filter((i) => i.type === 'game').map((i) => ({ id: i.id, name: i.name, secs: realSeconds(i.id) }))
    .filter((g) => g.secs >= 1800).sort((a, b) => b.secs - a.secs).slice(0, 12);
}

async function loadPicks(band) {
  dealPicksLoading = band;
  let r = null;
  try { r = await window.api.getPicks(dealsPlayed(), band); } catch { /* shown as "couldn't load" */ }
  dealPicksLoading = '';
  dealPicks[band] = r || { tags: [], items: [], failed: true };
  if (showing('deals')) render();
}

const dealDate = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

function dealCardHtml(d, i, price, meta) {
  return `<a class="n-card b-card deal" style="--i:${Math.min(i, 14)}" data-ext="${esc(d.url)}" title="${esc(d.title)}">
    <div class="n-card-img${d.image ? '' : ' none'}">${d.image ? `<img src="${esc(d.image)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" ${d.fallback ? `data-fallback="${esc(d.fallback)}"` : 'data-hide-self'}>` : ''}<span class="n-src">${esc(d.store)}</span>${d.discount ? `<span class="deal-off">−${d.discount}%</span>` : ''}</div>
    <div class="n-card-body"><b>${esc(d.title)}</b><div class="deal-price">${price}</div><small>${meta}</small></div></a>`;
}

function dealGrid(list, card) {
  if (!list) return '<div class="b-skel"><div class="b-skel-row"></div><div class="b-skel-row"></div></div>';
  return list.length ? `<div class="n-grid">${list.map(card).join('')}</div>` : '<div class="b-empty">Nothing right now</div>';
}

function renderDeals() {
  if (!dealsData && !dealsLoading) loadDeals(false);
  const band = prefs.settings.dealsBand || 'u10';
  const picks = dealPicks[band];
  if (!picks && dealPicksLoading !== band) loadPicks(band);
  const was = (s) => (s ? ` <s>${esc(s)}</s>` : '');

  const free = dealGrid(dealsData && dealsData.free, (d, i) => dealCardHtml(d, i, `<strong>Free</strong>${was(d.worth)}`, d.ends ? `Free until ${dealDate(d.ends)}` : 'Free for a limited time'));
  const sales = dealGrid(dealsData && [...dealsData.steam, ...dealsData.gog].sort((a, b) => b.discount - a.discount),
    (d, i) => dealCardHtml(d, i, `<strong>${esc(d.price)}</strong>${was(d.was)}`, d.ends ? `Sale ends ${dealDate(d.ends)}` : ''));
  let forYou;
  if (!dealsPlayed().length) forYou = '<div class="b-empty">Play a few games for a while and Nexus will pick games like them here.</div>';
  else if (picks && picks.failed) forYou = '<div class="b-empty">Couldn\'t reach Steam. Try Refresh in a moment.</div>';
  else forYou = dealGrid(picks && picks.items, (d, i) => dealCardHtml(d, i, `<strong>${esc(d.price)}</strong>`, `${d.pct}% positive · ${d.reviews.toLocaleString()} reviews · ${esc(d.because.join(', '))}`));

  content.innerHTML = `
    <div class="b-head"><div><h1 class="page-title">Deals</h1><p class="page-sub">Free games and sales on Steam, Epic, GOG and more${dealsData && dealsData.updated ? ` · updated ${timeAgo(dealsData.updated)}` : ''}</p></div>
      <div class="b-tools"><button class="btn" data-dsync title="Check again now">↻ Refresh</button></div></div>
    <div class="section-head deal-sec"><h2>Picked for you</h2></div>
    <div class="chips">${DEAL_BANDS.map(([k, l]) => `<button class="chip${k === band ? ' active' : ''}" data-dband="${k}">${l}</button>`).join('')}</div>
    ${picks && picks.tags && picks.tags.length ? `<p class="page-sub">Because you play a lot of ${esc(picks.tags.join(', '))}. Best-reviewed on Steam first, games you own left out.</p>` : ''}
    ${forYou}
    <div class="section-head deal-sec"><h2>Free to keep</h2></div>
    ${free}
    <div class="section-head deal-sec"><h2>On sale</h2></div>
    ${sales}`;
}

function initDeals() {
  content.addEventListener('click', async (e) => {
    if (!showing('deals')) return;
    const b = e.target.closest('[data-dband]');
    if (b) { prefs = await window.api.setSetting('dealsBand', b.dataset.dband); return render(); }
    if (e.target.closest('[data-dsync]')) { dealPicks = {}; loadDeals(true); render(); }
  });
}
