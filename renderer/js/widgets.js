// Every block a page is made of, in one list. The layout editor (layout-edit.js) uses it for names, sizes and the "+ Add" window.
//
//   page + key   which block it is. The key is "<css class>:<its heading, without numbers>" (layKey makes it).
//   w            columns (of 24) it gets when you add it to another page
//   min          narrowest it may get, in px, so nothing is cut off. Never shorter than its content, up to maxH px tall.
//   repeat       may be on several pages at once. Everything else moves.
//   fixed        only works on its own page (titles, filters, tabs). It can be removed and put back, not moved elsewhere.
const WIDGET_SIZE = { w: 12, min: 300, maxW: 24, maxH: 1200 };
const widgetList = (page, rows) => rows.map(([key, icon, name, desc, opt]) => ({ ...WIDGET_SIZE, ...opt, id: `${page}/${key}`, page, key, icon, name, desc }));
const STAT = { w: 5, min: 130, maxH: 400, repeat: true };
const WIDE = { w: 24, min: 340 };
const HEAD = { w: 24, min: 240, maxH: 400, fixed: true };

const WIDGETS = [
  ...widgetList('home', [
    ['update-banner:', '⬆️', 'Update available', 'Shows when a newer Nexus is out', { ...WIDE, fixed: true }],
    ['greeting:', '👋', 'Greeting', 'Good evening, and how much you played this week', { ...WIDE, maxH: 400 }],
    ['nowplaying:', '🟢', 'Now playing', 'The game that is running, and for how long', { ...WIDE, maxH: 400 }],
    ['hero:', '🎮', 'Jump back in', 'The big banner of the game you played last', WIDE],
    ['panel:news from your games', '📰', 'News from your games', 'The latest headlines', { w: 14 }],
    ['panel:overwatch', '🎯', 'Last Overwatch matches', 'Your last five, with a few reminders', { w: 10 }],
    ['section:gacha', '✨', 'Gacha strip', 'Stamina, banners and reset timers', WIDE],
    ['section:recently played', '🕹️', 'Recently played', 'A row of covers', WIDE],
    ['section:favourites', '⭐', 'Favourites', 'Everything you starred', WIDE],
    ['section:most played', '🏆', 'Most played', 'A row of covers (classic layout)', WIDE],
    ['section:backlog', '📦', 'Backlog', 'Games you never played', WIDE],
    ['section:your games', '📚', 'Your games', 'A row from your library', WIDE],
    ['section:recent apps', '🧩', 'Recent apps', 'Apps you opened lately', WIDE],
    ['section:websites', '🌐', 'Websites', 'Your saved sites', WIDE],
  ]),
  ...widgetList('games', [
    ['page-head:games', '🏷️', 'Title and sorting', '', HEAD],
    ['chips:', '🔘', 'Launcher filters', '', HEAD],
    ['chips:#2', '🔖', 'Tag filters', '', HEAD],
    ['section:', '🎮', 'All games', 'Your whole library', WIDE],
  ]),
  ...widgetList('apps', [['page-title:', '🏷️', 'Title', '', HEAD], ['page-sub:', '📝', 'Subtitle', '', HEAD], ['section:', '🧩', 'All apps', 'Every app Nexus found', WIDE]]),
  ...widgetList('web', [['page-title:', '🏷️', 'Title', '', HEAD], ['page-sub:', '📝', 'Subtitle', '', HEAD], ['section:', '🌐', 'All websites', 'Your saved sites, and the Add button', WIDE]]),
  ...widgetList('favorites', [['page-title:', '🏷️', 'Title', '', HEAD], ['section:games', '⭐', 'Favourite games', 'Games you starred', WIDE], ['section:apps & websites', '⭐', 'Favourite apps and websites', 'Everything else you starred', WIDE]]),
  ...widgetList('stats', [
    ['page-title:', '🏷️', 'Title', '', HEAD], ['page-sub:', '📝', 'Subtitle', '', HEAD],
    ['stat-card:total playtime', '⏱️', 'Total playtime', 'One number', STAT],
    ['stat-card:today', '📅', 'Played today', 'One number', STAT],
    ['stat-card:last  days', '🗓️', 'Last 7 days', 'One number', STAT],
    ['stat-card:current streak', '🔥', 'Current streak', 'Days in a row', STAT],
    ['stat-card:most played', '🏆', 'Most played game', 'Its name', STAT],
    ['stat-card:sessions recorded', '🔢', 'Sessions recorded', 'One number', STAT],
    ['stat-card:average session', '⌛', 'Average session', 'One number', STAT],
    ['stat-card:longest session', '🐢', 'Longest session', 'And which game', STAT],
    ['stat-card:days you played', '✅', 'Days you played', 'One number', STAT],
    ['stat-card:busiest day', '📈', 'Busiest day', 'And when it was', STAT],
    ['stat-card:games played', '🎮', 'Games played', 'Out of your library', STAT],
    ['facts-strip:', '💡', 'Fun facts', 'Your hours, in films and flights', { ...WIDE, maxH: 300 }],
    ['panel:last  days', '📊', 'Last 14 days', 'A bar for each day'],
    ['panel:when you play', '🕙', 'When you play', 'A bar for each hour'],
    ['panel:days of the week', '📆', 'Days of the week', 'A bar for each weekday'],
    ['panel:this week vs last week', '⚖️', 'This week and last week', 'Side by side'],
    ['panel:top games', '🥇', 'Top games', 'Your ranking'],
    ['panel:by launcher', '🚀', 'By launcher', 'Where your hours go'],
    ['section:your games in numbers', '🧮', 'Your games in numbers', 'The full table', { w: 24, min: 640 }],
    ['section:advancements', '🏅', 'Advancements', 'What you unlocked, and what is close', { w: 24, min: 420, maxH: 4000 }],
  ]),
  ...widgetList('barca', [
    ['b-head:', '🏷️', 'Title and refresh', '', HEAD],
    ['b-hero:', '⚽', 'Next Barça match', 'Countdown to kick-off', { ...WIDE, min: 460 }],
    ['b-tabs:', '🔘', 'Tabs', '', HEAD],
    ['b-panel:', '📋', 'Barça details', 'Fixtures, table or news, whichever tab you had open', { ...WIDE, min: 420, maxH: 4000 }],
  ]),
  ...widgetList('news', [
    ['page-title:', '🏷️', 'Title', '', HEAD], ['b-head:', '🏷️', 'Title and refresh', '', HEAD], ['chips:', '🔘', 'Filters', '', HEAD],
    ['nw-banners:', '🎏', 'Banner news', 'What is on right now in your gacha games', WIDE],
    ['nw-grid:', '📰', 'News by game', 'A card for each game', { ...WIDE, maxH: 4000 }],
  ]),
  ...widgetList('deals', [
    ['b-head:', '🏷️', 'Title and refresh', '', HEAD],
    ['lay-group:picked for you', '🎁', 'Picked for you', 'Deals like the games you play most', WIDE],
    ['lay-group:free to keep', '🆓', 'Free to keep', 'Games that cost nothing right now', WIDE],
    ['lay-group:on sale', '🏷️', 'On sale', 'The biggest Steam and GOG discounts', WIDE],
  ]),
  ...widgetList('clips', [
    ['page-title:', '🏷️', 'Title', '', HEAD], ['b-head:', '🏷️', 'Title and refresh', '', HEAD], ['chips:', '🔘', 'Game filters', '', HEAD],
    ['clip-grid:', '🎬', 'Your clips', 'From Medal', { ...WIDE, maxH: 4000 }],
  ]),
  ...widgetList('gacha', [
    ['page-title:', '🏷️', 'Title', '', HEAD], ['gx-top:', '🏷️', 'Title and refresh', '', HEAD], ['gx-tabs:', '🔘', 'Game tabs', '', HEAD],
    ['gx-hero:', '⏳', 'Resets and Play', 'Daily and weekly reset, and when the banner ends', { ...WIDE, min: 480 }],
    ['lay-group:current banner', '🌟', 'Current banner', 'Who is on it, and until when', { ...WIDE, min: 420 }],
    ['lay-group:next banner', '🔮', 'Next banner', 'Who comes next', { ...WIDE, min: 420 }],
    ['lay-group:your progress', '🔋', 'Your progress', 'Stamina, pity and pulls', { ...WIDE, min: 420 }],
    ['lay-group:good to know', '💡', 'Good to know', 'Tips for the game', { ...WIDE, min: 420 }],
    ['lay-group:look it up', '🔎', 'Look it up', 'Links to guides', WIDE],
  ]),
  ...widgetList('overwatch', [
    ['page-title:', '🏷️', 'Title', '', HEAD], ['page-sub:', '🔘', 'Filters', '', HEAD],
    ['stat-card:games logged', '🔢', 'Games logged', 'One number', STAT],
    ['stat-card:record', '⚔️', 'Record', 'Wins and losses', STAT],
    ['stat-card:win rate', '🎯', 'Win rate', 'One number', STAT],
    ['stat-card:current streak', '🔥', 'Win or loss streak', 'One number', STAT],
    ['stat-card:today', '📅', 'Overwatch today', 'Wins and losses', STAT],
    ['stat-card:rank progress', '📈', 'Rank progress number', 'From your entries', STAT],
    ['stat-card:today by role', '🛡️', 'Today by role', 'Tank, damage and support', STAT],
    ['panel:add a match', '➕', 'Add a match', 'Log a win or a loss', { w: 24, min: 460 }],
    ['panel:win rate by hero', '🦸', 'Win rate by hero', 'Bars', { w: 8 }],
    ['panel:win rate by map', '🗺️', 'Win rate by map', 'Bars', { w: 8 }],
    ['panel:by mode', '🎛️', 'By mode, role and map type', 'Bars', { w: 8 }],
    ['panel:win rate trend', '📉', 'Win rate trend', 'Rolling 10 games', { w: 8 }],
    ['panel:rank progress', '📈', 'Rank progress chart', 'Running total', { w: 8 }],
    ['panel:games per day', '📊', 'Overwatch games per day', 'Last 14 days', { w: 8 }],
    ['panel:win rate by time of day', '🕙', 'Win rate by time of day', 'Bars', { w: 8 }],
    ['panel:win rate by weekday', '📆', 'Win rate by weekday', 'Bars', { w: 8 }],
    ['panel:fun facts', '🎲', 'Overwatch fun facts', '', { w: 8 }],
    ['panel:career', '🎖️', 'Overwatch career', 'Rank and top heroes', { w: 8 }],
    ['panel:tips', '💡', 'Overwatch tips', 'From your recent games', { w: 8 }],
    ['panel:photo', '🖼️', 'Your photo', 'A picture you picked', { w: 8 }],
    ['panel:match history', '📜', 'Match history', 'Every match, editable', { w: 24, min: 800, maxH: 4000 }],
  ]),
];

const PAGE_NAMES = { home: 'Home', games: 'Games', apps: 'Apps', web: 'Websites', favorites: 'Favourites', stats: 'Stats', barca: 'Barça', news: 'News', deals: 'Deals', clips: 'Clips', gacha: 'Gacha', overwatch: 'Overwatch' };

// These have a heading that changes (the time of day, the game, the tab), so it can't be part of the key
const KEY_NO_NAME = /^(greeting|hero|nowplaying|update-banner|gx-hero|gx-top|b-hero|b-panel|b-head|page-title|facts-strip|empty|b-skel):.*?(#\d+)?$/;
const layKey = (k) => k.replace(KEY_NO_NAME, (_m, cls, n) => `${cls}:${n || ''}`);

// The registry entry for a block; one that isn't listed (a launcher group on Games, say) gets a plain one, and stays on its page
const widgetById = new Map(WIDGETS.map((w) => [w.id, w]));
function widgetOf(page, key) {
  const name = key.split(':').slice(1).join(':').replace(/#\d+$/, '').trim();
  return widgetById.get(`${page}/${key}`) || { ...WIDGET_SIZE, id: `${page}/${key}`, page, key, icon: '🧱', name: name ? name[0].toUpperCase() + name.slice(1) : 'Block', desc: '', fixed: true };
}
