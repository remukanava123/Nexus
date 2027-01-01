// Settings page. Every option is described in SETTINGS_SCHEMA and rendered generically.
const VIEW_OPTIONS = [['home', 'Home'], ['games', 'Games'], ['apps', 'Apps'], ['web', 'Websites'], ['favorites', 'Favourites'], ['stats', 'Stats'], ['gacha', 'Gacha helper']];

const SETTINGS_SCHEMA = [
  { id: 'appearance', title: 'Appearance', icon: '🎨', rows: [
    { key: 'theme', label: 'Theme', type: 'themes' },
    { key: 'accent', label: 'Accent colour', type: 'accent' },
    { key: 'cardSize', label: 'Cover size', desc: 'How big game covers are', type: 'range', min: 110, max: 230, step: 5, unit: 'px' },
    { key: 'radius', label: 'Corner roundness', type: 'range', min: 0, max: 28, step: 1, unit: 'px' },
    { key: 'uiScale', label: 'Interface size', desc: 'Scales text and everything else', type: 'range', min: 80, max: 130, step: 5, unit: '%' },
    { key: 'density', label: 'Density', type: 'select', options: [['comfortable', 'Comfortable'], ['compact', 'Compact']] },
    { key: 'fontFamily', label: 'Font', type: 'select', options: [['segoe', 'Segoe UI (default)'], ['system', 'System'], ['rounded', 'Rounded'], ['mono', 'Monospace'], ['serif', 'Serif']] },
    { key: 'bgStyle', label: 'Page background', type: 'select', options: [['none', 'Plain'], ['glow', 'Accent glow'], ['art', 'Blurred art of your last game']] },
    { key: 'wallpaper', label: 'Wallpaper of your last game (new layout)', type: 'toggle' },
    { key: 'wallHover', label: 'Wallpaper follows the game you point at', type: 'toggle', when: (s) => s.wallpaper !== false },
    { key: 'wallTint', label: 'Light up buttons in the game’s colour', type: 'toggle', when: (s) => s.wallpaper !== false },
    { key: 'bgStrength', label: 'Background strength', type: 'range', min: 0, max: 100, step: 5, unit: '%', when: (s) => s.bgStyle !== 'none' },
    { key: 'showBadges', label: 'Launcher badge on covers', type: 'toggle' },
    { key: 'showTitles', label: 'Game titles under covers', type: 'toggle' },
    { key: 'cardMeta', label: 'Under each cover', type: 'select', options: [['hours', 'Hours played'], ['lastPlayed', 'When you last played'], ['launcher', 'Launcher'], ['none', 'Nothing']] },
    { key: 'coverShape', label: 'Cover shape', desc: 'Wide and square covers are cut from the same art', type: 'select', options: [['portrait', 'Tall (box art)'], ['square', 'Square'], ['landscape', 'Wide']] },
    { key: 'hoverEffect', label: 'Pointing at a cover', type: 'select', options: [['lift', 'Lifts up'], ['zoom', 'Zooms in'], ['glow', 'Glows in the accent colour'], ['none', 'Just an outline']] },
    { key: 'cardGap', label: 'Space between covers', type: 'range', min: 6, max: 40, step: 2, unit: 'px' },
    { key: 'showFavStar', label: 'Star on favourites', type: 'toggle' },
    { key: 'showRunningBadge', label: '“Playing” label on running games', type: 'toggle' },
  ] },
  { id: 'effects', title: 'Effects & speed', icon: '✨', rows: [
    { type: 'effects', label: 'Effects', desc: 'Full: everything moves and glows. Calm: soft fades, nothing that follows your pointer. Off: no motion or blur at all' },
    { key: 'animations', label: 'Animations', desc: 'Hover effects, transitions and confetti. Off also stops the ones below', type: 'toggle', fx: true },
    { key: 'blur', label: 'Blur effects', desc: 'The frosted-glass look behind menus and panels', type: 'toggle', fx: true },
    { key: 'bootAnimation', label: 'Startup animation', desc: 'The logo splash when Nexus opens', type: 'toggle', fx: true },
    { key: 'launchFade', label: 'Fade out when launching', desc: 'A slow fade instead of vanishing instantly', type: 'toggle', fx: true },
    { key: 'entranceAnim', label: 'Page-opening animation', desc: 'Covers and cards fade up one after another when you open a page', type: 'toggle', fx: true },
    { key: 'navIconAnim', label: 'Animated sidebar icons', desc: 'The little hop, spin or twinkle when you point at a sidebar button', type: 'toggle', fx: true },
    { key: 'hoverSpotlight', label: 'Spotlight on cards', desc: 'A soft light that follows the pointer over covers and cards', type: 'toggle', fx: true },
    { key: 'clickRipple', label: 'Click ripples', desc: 'A ripple where you click a button or cover', type: 'toggle', fx: true },
    { key: 'coverShadows', label: 'Shadows under covers', desc: 'Turn off for flat covers, which draw faster', type: 'toggle', fx: true },
    { key: 'perfMode', label: 'Performance mode', desc: 'For when scrolling or hovering feels laggy. Switches off the slowest effects, whatever you picked above', type: 'toggle' },
    { key: 'lowResource', label: 'Hardware acceleration', desc: 'Draws Nexus with your graphics card, which is smoother. Off frees some memory, and can help if Nexus flickers or shows a black window. A change only takes effect after you restart Nexus', type: 'toggle', invert: true },
    { type: 'action', label: 'Restart Nexus to finish', desc: 'Hardware acceleration was changed. Nexus closes and opens again', button: 'Restart now', act: 'restart', when: (s) => s.lowResource !== !!prefs.accelOff },
  ] },
  { id: 'sidebar', title: 'Layout & sidebar', icon: '🧭', extra: ['uiLayout'], rows: [
    { key: 'layout', label: 'Layout', desc: 'New: slim icon rail, search in the title bar, a dashboard Home and a tabbed game page', type: 'select', options: [['new', 'New'], ['classic', 'Classic']] },
    { key: 'customUi', label: 'Customise the layout', desc: 'Drag any block of a page anywhere, make it wider or narrower, and reorder the sidebar. Everything snaps into place. Off: the normal layout (yours is kept)', type: 'toggle' },
    { type: 'action', label: 'Edit the layout', desc: 'Also the arrows button at the bottom of the sidebar. Open any page while editing to change that one too', button: 'Edit…', act: 'editLayout', when: (s) => s.customUi },
    { key: 'sidebarColors', label: 'Colourful icons', desc: 'Each button its own colour. Off: everything in your accent colour', type: 'toggle' },
    { key: 'navApps', label: 'Show Apps', type: 'toggle' },
    { key: 'navWeb', label: 'Show Websites', type: 'toggle' },
    { key: 'navFavorites', label: 'Show Favourites', type: 'toggle' },
    { key: 'navStats', label: 'Show Stats', type: 'toggle' },
    { key: 'navNews', label: 'Show News', type: 'toggle' },
    { key: 'navDeals', label: 'Show Deals', type: 'toggle' },
    { key: 'navClips', label: 'Show Clips', type: 'toggle' },    { key: 'navBarca', label: 'Show Barça', type: 'toggle' },
  ] },
  { id: 'home', title: 'Home page', icon: '🏠', rows: [
    { key: 'greeting', label: 'Greeting', desc: '“Good evening” and a quick summary', type: 'toggle' },
    { key: 'homeHero', label: 'Jump-back-in banner', type: 'toggle' },
    { key: 'homeGacha', label: 'Gacha strip', desc: 'Stamina, the current banner and reset timers', type: 'toggle' },
    { key: 'homeRecent', label: 'Recently played', type: 'toggle' },
    { key: 'homeFavorites', label: 'Favourites', type: 'toggle' },
    { key: 'homeMostPlayed', label: 'Most played', type: 'toggle', when: (s) => s.layout === 'classic' },
    { key: 'homeBacklog', label: 'Backlog (never played)', type: 'toggle' },
    { key: 'homeGames', label: 'Your games', type: 'toggle' },
    { key: 'homeApps', label: 'Recent apps', type: 'toggle' },
    { key: 'homeWeb', label: 'Websites', type: 'toggle' },
    { key: 'rowCount', label: 'Games per row', type: 'range', min: 6, max: 24, step: 1, unit: '' },
  ] },
  { id: 'library', title: 'Library', icon: '📚', rows: [
    { key: 'clickAction', label: 'Clicking a game', type: 'select', options: [['details', 'Opens its page'], ['launch', 'Launches it right away']] },
    { key: 'defaultView', label: 'Start on', type: 'select', options: VIEW_OPTIONS },
    { key: 'gamesSort', label: 'Sort games by', type: 'select', options: [['name', 'Name (A–Z)'], ['recent', 'Recently played'], ['played', 'Most played'], ['source', 'Launcher']] },
    { key: 'groupByLauncher', label: 'Group games by launcher', type: 'toggle' },
    { key: 'rescanOnShow', label: 'Look for new games when opened', desc: 'Rescans if it has been a while', type: 'toggle' },
    { key: 'searchApps', label: 'Search finds apps', type: 'toggle' },
    { key: 'searchWeb', label: 'Search finds websites', type: 'toggle' },
    { key: 'dealsNotify', label: 'Tell me about free games', desc: 'A notification when a game becomes free to keep on Steam, Epic, GOG and other big stores (checked every few hours)', type: 'toggle' },
  ] },
  { id: 'window', title: 'Window & launching', icon: '🪟', rows: [
    { key: 'hideOnLaunch', label: 'Step behind apps and sites you launch', desc: 'Nexus fades out, lets the app come to the front, and waits right behind it. It never closes itself. Games always get the launch cover', type: 'toggle' },
    { key: 'startWithWindows', label: 'Start with Windows', desc: 'Always opens in a normal window, never fullscreen', type: 'toggle' },
    { key: 'startInTray', label: 'Start hidden in the tray', desc: 'When it starts with Windows, no window opens until you click the tray icon', type: 'toggle', when: (s) => s.startWithWindows },
    { key: 'closeToTray', label: 'Closing the window keeps Nexus in the tray', desc: 'Needed for playtime tracking and alerts. Right-click the tray icon to restore or quit', type: 'toggle' },
    { key: 'minimizeToTray', label: 'Minimising also goes to the tray', desc: 'Off: the window stays on the taskbar', type: 'toggle' },
    { key: 'rememberWindow', label: 'Remember the window', desc: 'Opens with the size and place it had last time, maximised if it was', type: 'toggle' },
    { key: 'alwaysOnTop', label: 'Always on top', type: 'toggle' },
    { key: 'startFullscreen', label: 'Open fullscreen', desc: 'When you open Nexus yourself. Not when it starts with Windows', type: 'toggle' },
    { key: 'startBigScreen', label: 'Open in big-screen mode', desc: 'Fullscreen couch mode when you open Nexus yourself', type: 'toggle' },
    { key: 'launchConfetti', label: 'Confetti when launching', desc: 'Because why not', type: 'toggle' },
    { key: 'gameMode', label: 'While a game is running', desc: 'Nexus never closes. Behind: fullscreen right behind the game, so quitting or alt-tabbing lands on Nexus. On top: stays above it at 1% opacity and click-through, and goes solid the moment the game closes or crashes (it can cost a little performance in exclusive-fullscreen games). Behind turns into On top when “Always on top” is on.', type: 'select', options: [['behind', 'Stay behind the game'], ['ghost', 'Stay on top, nearly invisible']] },
    { key: 'returnAfterGame', label: 'Come back when the game closes', desc: 'When you quit a game, Nexus comes straight back so you never see the desktop', type: 'toggle' },
    { key: 'returnFullscreen', label: 'Come back fullscreen', type: 'toggle', when: (s) => s.returnAfterGame },
    { key: 'autoUpdate', label: 'Install game updates when launching', desc: 'If a game or its launcher needs an update, Nexus presses Update for you and shows the progress. Install and Download buttons are never pressed.', type: 'toggle' },
    { key: 'launchCover', label: 'Full-screen launch cover', desc: 'While a game starts, Nexus goes fullscreen with its art, tips and a progress bar', type: 'toggle' },
    { key: 'coverTips', label: 'Tips and trivia on the launch cover', type: 'toggle', when: (s) => s.launchCover },
    { key: 'coverArt', label: 'Game art behind the launch cover', type: 'toggle', when: (s) => s.launchCover },
    { key: 'launchMinWidth', label: 'Smallest window that counts as the game', desc: 'Smaller windows are treated as a launcher, splash or anti-cheat and ignored (16:9, so 1600 means 1600×900). Lower it for games you play in a small window; 0 means only tiny windows are ignored.', type: 'range', min: 0, max: 1920, step: 80, unit: ' px' },
    { key: 'launchExtraWait', label: 'Extra wait before fading', desc: 'After the game window has settled. Raise it if Nexus fades too early. Nexus also waits until it hears the game\'s own sound.', type: 'range', min: 0, max: 20, step: 1, unit: ' s' },
    { key: 'hotkey', label: 'Quick-open shortcut', desc: 'Works from anywhere in Windows', type: 'hotkey' },
  ] },
  { id: 'overlay', title: 'Game overlay', icon: '🎵', rows: [
    { key: 'overlay', label: 'Show the overlay while a game runs', desc: 'Small click-through widgets on top of your game. Games in exclusive fullscreen can hide it; borderless windowed works best.', type: 'toggle' },
    { key: 'overlayStyle', label: 'Overlay look', type: 'select', options: [['sleek', 'Sleek (small and see-through)'], ['full', 'Full (big cards, spinning CD)']], when: (s) => s.overlay },
    { key: 'overlayKey', label: 'Shortcut: show or hide the overlay', type: 'hotkey', when: (s) => s.overlay },
    { key: 'overlayEditKey', label: 'Shortcut: edit the overlay layout', type: 'hotkey', when: (s) => s.overlay },
    { key: 'owTag', label: 'Your Overwatch BattleTag', desc: 'For your overlay stats, career card and career hours. Your profile must be public', type: 'text', placeholder: 'Name#1234' },
    { key: 'overlayPc', label: 'PC usage', desc: 'How hard your processor, graphics card and memory are working. Any make of card (AMD, NVIDIA, Intel)', type: 'toggle', when: (s) => s.overlay },
    { key: 'overlayBattery', label: 'Device batteries', desc: 'PlayStation and wireless Xbox controllers, and Bluetooth headsets, mice and controllers that tell Windows their battery. Others stay hidden', type: 'toggle', when: (s) => s.overlay },
    { key: 'padWake', label: 'Ask PlayStation controllers for their battery over Bluetooth', desc: 'They only send it when asked. Older games that read the controller directly can stop seeing it until you reconnect it, so this is off by default. Not needed on a cable, or when Steam Input is on', type: 'toggle', when: (s) => s.overlay && s.overlayBattery },
    { key: 'overlayMusic', label: 'Music', desc: 'Cover art, a spinning CD, live sound bars and a progress bar for whatever Windows is playing (Spotify, YouTube, ...)', type: 'toggle', when: (s) => s.overlay },
    { key: 'overlayBars', label: 'Sound bars', desc: 'Bars that move with the sound your PC plays', type: 'toggle', when: (s) => s.overlay && s.overlayMusic },
    { key: 'overlayStats', label: 'Overwatch stats', desc: 'Rank, win rate, KDA and top heroes while Overwatch runs. Your Overwatch career profile must be set to public.', type: 'toggle', when: (s) => s.overlay },
    { type: 'action', label: 'Edit overlay layout', desc: 'The layout every game uses unless it has its own (below). Drag every widget wherever you want on your screen, scroll over one to resize it, and switch widgets (PC usage, device batteries, clock...) on or off.', button: 'Edit…', act: 'editOverlay', when: (s) => s.overlay },
    { key: 'overlayGames', label: 'Games with the overlay', desc: 'Untick the games it should stay away from. “Own layout” gives a game its own widgets, places and sizes; the others use the layout above.', type: 'overlayGames', when: (s) => s.overlay },
    { key: 'overlayOpacity', label: 'Overlay brightness', desc: 'Fades the whole overlay', type: 'range', min: 30, max: 100, step: 5, unit: '%', when: (s) => s.overlay },
    { type: 'action', label: 'Competitive record', desc: 'The record and last 5 games of today, from the matches you add on the Overwatch page.', button: 'Clear today', act: 'resetToday', confirm: true, danger: true, when: (s) => s.overlay },
    { key: 'owAutoTrack', label: 'Overwatch: log results automatically (experimental)', desc: 'Notices new competitive wins and losses in your Overwatch stats. The stats site updates with a delay, so it can arrive late; turn it off if you prefer adding them yourself.', type: 'toggle', when: (s) => s.overlay && s.overlayStats },
  ] },
  { id: 'desktop', title: 'Nexus as your desktop', icon: '🖥', rows: [
    { type: 'action', label: 'Use Nexus as my Windows desktop',
      desc: () => !shellInfo ? 'Checking…' : !shellInfo.packaged ? 'Only available in the built Nexus exe'
        : shellInfo.other ? 'Windows already has a custom desktop set, so Nexus leaves it alone'
        : shellInfo.enabled ? 'On. After your next sign-in Nexus is the desktop: no wallpaper, taskbar or Start menu'
        : 'Sign in straight to Nexus: no wallpaper, taskbar or Start menu. Easy to undo',
      button: () => (shellInfo && shellInfo.enabled ? 'Restore Windows desktop' : 'Set up…'),
      act: () => (shellInfo && shellInfo.enabled ? 'shellDisable' : 'shellEnable'),
      disabled: () => !shellInfo || !shellInfo.packaged || shellInfo.other },
    { key: 'shellRunStartup', label: 'Start my Windows startup apps', desc: 'Explorer normally starts Steam, Discord and the like at sign-in. Nexus does it when it is the desktop', type: 'toggle', when: () => shellInfo && shellInfo.enabled },
    { type: 'action', label: 'Open the Windows desktop now', desc: 'Starts the taskbar and Start menu for this session', button: 'Open', act: 'windowsDesktop', when: () => prefs.shell },
  ] },
  { id: 'sound', title: 'Sound', icon: '🔊', rows: [
    { key: 'sounds', label: 'Interface sounds', desc: 'The master switch for every sound below', type: 'toggle' },
    { key: 'soundVolume', label: 'Volume', type: 'range', min: 0, max: 100, step: 5, unit: '%', when: (s) => s.sounds },
    { key: 'hoverSounds', label: 'Sidebar hover sounds', desc: 'A very quiet sound when you point at an animated sidebar button: a goal net for Barça, a cryptic computer noise for Stats, and so on. Off means silence on hover', type: 'toggle', when: (s) => s.sounds },
    { key: 'hoverVolume', label: 'Hover sound volume', type: 'range', min: 5, max: 100, step: 5, unit: '%', when: (s) => s.sounds && s.hoverSounds },
    { key: 'soundClicks', label: 'Click and menu sounds', desc: 'The little ticks and chimes when you open a game page, close it, spin the picker or move around big-screen mode', type: 'toggle', when: (s) => s.sounds },
    { key: 'soundLaunch', label: 'Launch sound', desc: 'The rising sweep when a game starts', type: 'toggle', when: (s) => s.sounds },
    { key: 'soundBoot', label: 'Startup chime', desc: 'The soft chord when Nexus opens', type: 'toggle', when: (s) => s.sounds },
    { key: 'ambientHum', label: 'Ambient hum in big-screen mode', desc: 'A very faint background drone', type: 'toggle', when: (s) => s.sounds },
  ] },
  { id: 'playtime', title: 'Playtime', icon: '⏱', rows: [
    { key: 'trackPlaytime', label: 'Track playtime', desc: 'Checks which games are running every few seconds', type: 'toggle' },
    { key: 'hoursMode', label: 'Hours to show', desc: 'On covers, game pages and Stats. Advancements always count your real total', type: 'select', options: [['total', 'Total hours (Steam, your profile or typed in)'], ['nexus', 'Only hours counted by Nexus'], ['both', 'Total, plus the Nexus part']] },
    { key: 'hoursFormat', label: 'Hours look like', type: 'select', options: [['short', '12.5h'], ['long', '12h 30m']] },
    { key: 'weekStart', label: 'Week starts on', desc: 'For the days-of-the-week chart', type: 'select', options: [['monday', 'Monday'], ['sunday', 'Sunday']] },
    { key: 'lifetimeHours', label: 'Show hours from before Nexus', desc: 'Total hours come from Steam on this PC and your Overwatch profile. For any other game, type the number in on its page', type: 'toggle' },
    { key: 'clipsFolder', label: 'Medal clip folder', desc: 'Leave empty to use the folder set in Medal. Clips show on the Clips page and on each game’s page', type: 'text', placeholder: 'D:\\Medal\\Clips' },
    { key: 'badgePopups', label: 'Advancement popups', desc: 'A Steam-style popup in the corner when you unlock an advancement, even while a game is open', type: 'toggle' },
    { key: 'toastCorner', label: 'Popup corner', type: 'select', options: [['bottom-right', 'Bottom right'], ['top-right', 'Top right'], ['bottom-left', 'Bottom left'], ['top-left', 'Top left']], when: (s) => s.badgePopups },
    { key: 'toastSeconds', label: 'Popup stays for', type: 'range', min: 3, max: 15, step: 1, unit: ' s', when: (s) => s.badgePopups },
    { type: 'action', label: 'Preview advancement popup', desc: 'Shows the popup and plays its sound', button: 'Preview', act: 'previewBadge', when: (s) => s.badgePopups },
    { key: 'breakReminder', label: 'Break reminders', desc: 'A notification during long sessions', type: 'toggle' },
    { key: 'breakMinutes', label: 'Remind me every', type: 'range', min: 30, max: 300, step: 15, unit: ' min', when: (s) => s.breakReminder },
  ] },
  { id: 'gacha', title: 'Gacha helper', icon: '✨', rows: [
    { key: 'region', label: 'Server region', desc: 'Decides when your daily and weekly resets happen', type: 'select', options: Object.entries(Gacha.REGIONS).map(([k, r]) => [k, r.label]) },
    { key: 'showGachaNav', label: 'Show “Gacha” in the sidebar', type: 'select', options: [['auto', 'When a gacha game is installed'], ['always', 'Always'], ['never', 'Never']] },
    { key: 'notifyStamina', label: 'Notify when stamina is full', type: 'toggle' },
    { key: 'notifyReset', label: 'Notify at daily reset', type: 'toggle' },
  ] },
  { id: 'barca', title: 'Barça', icon: '⚽', rows: [
    { key: 'barcaKickoff', label: 'Remind me before Barça play', desc: 'One notification before kick-off. Nothing during the game, so no score spoilers', type: 'toggle' },
    { key: 'barcaKickoffMins', label: 'How long before', type: 'range', min: 5, max: 120, step: 5, unit: ' min', when: (s) => s.barcaKickoff },
    { key: 'barcaRivals', label: 'Rival updates', desc: 'When Real Madrid or Atlético kick off, concede, and how their game ends. Never during a Clásico or other Barça game', type: 'toggle' },
  ] },
  { id: 'data', title: 'Data & maintenance', icon: '🧰', rows: [
    { key: 'checkUpdates', label: 'Tell me when a new version is out', desc: 'Checks GitHub now and then. Nothing is downloaded until you open the release page', type: 'toggle' },
    { key: 'checkGameUpdates', label: 'Show which games need an update', desc: 'An "Update" label on the cover. Steam games, Battle.net games, Star Rail, Genshin, Zenless Zone Zero and Wuthering Waves; Epic and EA keep this to themselves', type: 'toggle' },
    { key: 'gachaBuilds', label: 'Look up character builds', desc: 'Clicking a character on the Gacha page shows its tier and best relics from Prydwen.gg (Honkai: Star Rail for now)', type: 'toggle' },
    { type: 'action', label: 'Check for updates', desc: () => `You have Nexus ${prefs.version || ''}`, button: 'Check now', act: 'checkUpdate' },
    { type: 'action', label: 'Rescan library', desc: 'Look for newly installed games and apps', button: 'Rescan', act: 'rescan' },
    { type: 'action', label: 'Restore hidden items', desc: () => `${prefs.hidden.length} hidden`, button: 'Restore all', act: 'unhide', disabled: () => !prefs.hidden.length },
    { type: 'action', label: 'Back up your data', desc: 'Favourites, playtime, gacha progress, settings', button: 'Export…', act: 'export' },
    { type: 'action', label: 'Save only your settings', desc: 'A small file for another PC, without your playtime or games', button: 'Export settings…', act: 'exportSettings' },
    { type: 'action', label: 'Restore from a file', desc: 'Loads a backup or a settings file made by Export. A settings file leaves your other data alone', button: 'Import…', act: 'import' },
    { type: 'action', label: 'Refresh covers & screenshots', desc: 'Clears downloaded art and searches again', button: 'Clear cache', act: 'clearCache', confirm: true },
    { type: 'action', label: 'Reset playtime', desc: 'Deletes all tracked hours and sessions', button: 'Reset…', act: 'resetPlaytime', confirm: true, danger: true },
    { type: 'action', label: 'Reset all settings', desc: 'Back to the defaults (your data stays)', button: 'Reset…', act: 'resetSettings', confirm: true, danger: true },
    { type: 'action', label: 'Data folder', desc: 'Where Nexus keeps its files', button: 'Open', act: 'openFolder' },
    { type: 'action', label: 'Welcome guide', desc: 'Run the first-time setup again', button: 'Open', act: 'welcome' },
    { type: 'action', label: 'Replay setup / What’s new', desc: 'The short tour you get after an update', button: 'Replay', act: 'whatsNew' },
  ] },
];

// Linux (Fedora, Bazzite): drop what only exists on Windows and reword the rest
if (window.api.platform === 'linux') {
  SETTINGS_SCHEMA.splice(SETTINGS_SCHEMA.findIndex((x) => x.id === 'desktop'), 1);
  const win = SETTINGS_SCHEMA.find((x) => x.id === 'window');
  win.rows = win.rows.filter((r) => !['gameMode', 'autoUpdate'].includes(r.key));
  for (const r of win.rows) {
    if (r.key === 'startWithWindows') r.label = 'Start with the desktop session';
    if (r.key === 'hotkey') r.desc = 'Works from anywhere. On Wayland your desktop may ask you to approve it';
  }
}

// Rows only the Advanced tab has. Everything else is on both tabs; the Home page and Desktop sections are advanced as a whole.
const ADVANCED_ROWS = new Set(['gachaBuilds', 'radius', 'uiScale', 'density', 'bgStyle', 'wallpaper', 'wallHover', 'wallTint', 'bgStrength', 'showBadges', 'showTitles',
  'coverShape', 'hoverEffect', 'cardGap', 'showFavStar', 'showRunningBadge',
  'sidebarColors', 'navApps', 'navWeb', 'navFavorites', 'navStats', 'navNews', 'navDeals', 'navClips', 'navBarca', 'clipsFolder',
  'groupByLauncher', 'rescanOnShow', 'searchApps', 'searchWeb', 'coverTips', 'coverArt', 'hoursFormat', 'weekStart', 'toastCorner', 'toastSeconds',
  'hideOnLaunch', 'minimizeToTray', 'padWake', 'alwaysOnTop', 'startFullscreen', 'startBigScreen', 'launchConfetti', 'gameMode', 'returnFullscreen', 'autoUpdate', 'launchMinWidth', 'launchExtraWait',
  'overlayBars', 'overlayStats', 'editOverlay', 'overlayGames', 'overlayOpacity', 'resetToday', 'owAutoTrack',
  'ambientHum', 'hoverVolume',
  'breakMinutes', 'previewBadge',
  'showGachaNav', 'notifyStamina', 'notifyReset', 'barcaKickoffMins',
  'unhide', 'clearCache', 'resetPlaytime', 'resetSettings', 'openFolder', 'welcome']);
for (const sec of SETTINGS_SCHEMA) {
  for (const r of sec.rows) {
    const name = r.key || (typeof r.act === 'string' ? r.act : ''); // (a function act belongs to the Desktop section, which is advanced anyway)
    r.adv = sec.id === 'home' || sec.id === 'desktop' || ADVANCED_ROWS.has(name);
  }
}

// One choice for all the effect switches (Settings → Effects & speed). "Custom" is any other mix.
const FX_KEYS = ['animations', 'blur', 'bootAnimation', 'launchFade', 'entranceAnim', 'navIconAnim', 'hoverSpotlight', 'clickRipple', 'coverShadows'];
const FX_LEVELS = { full: FX_KEYS, calm: ['animations', 'blur', 'launchFade', 'coverShadows'], off: [] }; // which ones are on
const fxLevel = (s) => Object.keys(FX_LEVELS).find((l) => FX_KEYS.every((k) => (s[k] !== false) === FX_LEVELS[l].includes(k))) || 'custom';
let fxMore = false; // the single switches are unfolded

const prettyAccel = (a) => String(a || '').replace('Control', 'Ctrl').replace('Super', 'Win').replace(/\+/g, ' + ');

function settingRow(row, s) {
  if (row.when && !row.when(s)) return '';
  const v = row.invert ? !s[row.key] : s[row.key];
  const label = `<div class="set-label">${esc(row.label)}${row.desc ? `<small>${esc(typeof row.desc === 'function' ? row.desc() : row.desc)}</small>` : ''}</div>`;
  let ctl = '';
  switch (row.type) {
    case 'toggle': ctl = `<button class="switch${v ? ' on' : ''}" role="switch" aria-checked="${!!v}" data-set="${row.key}"></button>`; break;
    case 'select': ctl = `<select data-set="${row.key}">${row.options.map(([val, name]) => `<option value="${esc(val)}"${val === v ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select>`; break;
    case 'range': ctl = `<div class="range-wrap"><input type="range" data-set="${row.key}" min="${row.min}" max="${row.max}" step="${row.step}" value="${v}"><span class="range-val" data-range-for="${row.key}">${v}${row.unit}</span></div>`; break;
    case 'text': ctl = `<input type="text" class="text-in" data-set="${row.key}" value="${esc(v)}" placeholder="${esc(row.placeholder || '')}" spellcheck="false" style="width:200px">`; break;
    case 'effects': {
      const cur = fxLevel(s);
      ctl = `<div class="set-seg">${[['full', 'Full'], ['calm', 'Calm'], ['off', 'Off'], ...(cur === 'custom' ? [['custom', 'Custom']] : [])].map(([k, n]) => `<button class="${k === cur ? 'active' : ''}" aria-pressed="${k === cur}" data-fxlevel="${k}">${n}</button>`).join('')}</div>${s.settingsView === 'advanced' ? '' : `<button class="btn small" data-fxmore aria-expanded="${fxMore}">${fxMore ? 'Less' : 'More'}</button>`}`;
      break;
    }
    case 'overlayGames': return `<div class="set-row block">${label}${overlayGamesHtml(v || [])}</div>`;
    case 'hotkey': ctl = `${(prefs.keysTaken || {})[row.key] ? '<small class="set-warn">In use by another app. Pick another</small>' : ''}<button class="btn hotkey-btn" data-hotkey="${row.key}" title="Click, then press the new shortcut">${esc(prettyAccel(v))}</button>`; break;
    case 'action': ctl = `<button class="btn${row.danger ? ' danger' : ''}" data-sact="${typeof row.act === 'function' ? row.act() : row.act}"${row.confirm ? ' data-confirm' : ''}${row.disabled && row.disabled() ? ' disabled' : ''}>${esc(typeof row.button === 'function' ? row.button() : row.button)}</button>`; break;
    case 'themes': return `<div class="set-row block">${label}<div class="theme-grid">${Object.entries(THEMES).map(([k, t]) => `<button class="theme-swatch${k === v ? ' active' : ''}" data-theme-pick="${k}" style="--a:${t.bg};--b:${t.s1};--c:${t.s3}"><i></i><span>${t.label}</span></button>`).join('')}</div></div>`;
    case 'accent': return `<div class="set-row block">${label}<div class="accent-row">${ACCENTS.map((c) => `<button class="accent-dot${c.toLowerCase() === String(v).toLowerCase() ? ' active' : ''}" data-accent-pick="${c}" style="background:${c}" title="${c}"></button>`).join('')}<label class="accent-custom" title="Pick any colour"><input type="color" data-set="accent" value="${esc(v)}"><span>Custom</span></label></div></div>`;
    default: return '';
  }
  return `<div class="set-row">${label}<div class="set-ctl">${ctl}</div></div>`;
}

// Whether Nexus is set up as the Windows desktop (asked from the main process; the rows redraw when it answers)
let shellInfo = null;
function refreshShellInfo() {
  if (window.api.platform === 'linux') return Promise.resolve();
  return window.api.shellStatus().then((i) => {
    const same = JSON.stringify(i) === JSON.stringify(shellInfo);
    shellInfo = i;
    const card = document.querySelector('#set-desktop .set-card');
    const sec = SETTINGS_SCHEMA.find((x) => x.id === 'desktop');
    if (!same && card) card.innerHTML = sec.rows.map((r) => settingRow(r, prefs.settings)).join('');
  }).catch(() => {});
}

let settingsSec = '';
let settingsFind = ''; // what is typed in the Settings search box

// Every option whose name, description or choices has all the words, whichever tab and section it is on
function settingsFound(s) {
  const words = settingsFind.toLowerCase().split(/\s+/).filter(Boolean);
  const has = (t) => { t = t.toLowerCase(); return words.every((w) => t.includes(w)); };
  const text = (r, sec) => [sec.title, r.label, typeof r.desc === 'function' ? r.desc() : r.desc, ...(Array.isArray(r.options) ? r.options.map((o) => o[1]) : [])].join(' ');
  const hits = SETTINGS_SCHEMA.map((sec) => ({ sec, html: sec.rows.filter((r) => has(text(r, sec))).map((r) => settingRow(r, s)).join('') })).filter((x) => x.html);
  return hits.map(({ sec, html }) => `<section class="set-section"><h2>${sec.icon} ${esc(sec.title)}</h2><div class="set-card">${html}</div></section>`).join('')
    || `<div class="empty"><strong>No option called “${esc(settingsFind)}”</strong>Try another word, for example “sound”, “cover” or “shortcut”.</div>`;
}

function renderSettings() {
  const s = prefs.settings;
  const adv = s.settingsView === 'advanced';
  setTimeout(refreshShellInfo, 0);
  // Advanced shows every option; Basic leaves the advanced ones out, and a section with nothing left disappears
  const sections = SETTINGS_SCHEMA.map((sec) => ({ sec, html: sec.rows.filter((r) => adv || (!r.adv && (!r.fx || fxMore))).map((r) => settingRow(r, s)).join('') })).filter((x) => x.html.trim());
  const shortcutsHtml = `<section class="set-section"><h2>⌨ Shortcuts</h2><div class="set-card"><div class="set-row block"><div class="shortcuts">
      <span><kbd>${esc(prettyAccel(s.hotkey))}</kbd> Show or hide Nexus</span>${s.overlay ? `<span><kbd>${esc(prettyAccel(s.overlayKey))}</kbd> Show or hide the overlay</span><span><kbd>${esc(prettyAccel(s.overlayEditKey))}</kbd> Edit the overlay</span>` : ''}<span><kbd>F11</kbd> Big-screen mode</span><span><kbd>Esc</kbd> Close / back</span>
      <span><kbd>Enter</kbd> Launch the top search result</span><span><kbd>Ctrl</kbd> + <kbd>R</kbd> Pick a game for me</span><span>Just start typing to search</span>
    </div></div></div></section>`;
  const aboutHtml = `<section class="set-section"><h2>ℹ️ About</h2><div class="set-card"><div class="set-row block"><div class="about"><img src="../assets/logo.svg" alt=""><div><b>Nexus ${esc(prefs.version || '')}</b><small>Made by Claude, an AI assistant from Anthropic, written and tested with Claude Code.<br>Free and open source. Your library and settings stay on this PC.</small></div></div></div></div></section>`;
  const secHtml = ({ sec, html }) => `
      <section class="set-section" id="set-${sec.id}">
        <h2>${sec.icon} ${esc(sec.title)}${sectionKeys(sec).length ? `<button class="set-reset" data-secreset="${sec.id}" title="Puts this section back to its defaults, Basic and Advanced. Your BattleTag and clip folder stay">Reset section</button>` : ''}</h2>
        <div class="set-card">${html}</div>
      </section>`;
  const tabs = `<div class="set-top"><div class="set-tabs"><button class="${adv ? '' : 'active'}" data-stab="basic">Basic</button><button class="${adv ? 'active' : ''}" data-stab="advanced">Advanced</button></div>
    <input type="search" class="text-in set-find" id="setFind" placeholder="Search options…" aria-label="Search options" value="${esc(settingsFind)}" autocomplete="off" spellcheck="false"></div>`;
  if (settingsFind.trim()) {
    content.innerHTML = `<h1 class="page-title">Settings</h1>${tabs}<div id="setFound">${settingsFound(s)}</div>`;
  } else if (s.layout !== 'classic') {
    // New layout: a list of topics on the left, one topic at a time on the right
    const entries = sections.map((x) => ({ id: x.sec.id, icon: x.sec.icon, title: x.sec.title, html: secHtml(x) }));
    entries.push({ id: 'about', icon: 'ℹ️', title: 'Shortcuts and about', html: shortcutsHtml + aboutHtml });
    const cur = entries.find((e) => e.id === settingsSec) || entries[0];
    content.innerHTML = `
      <h1 class="page-title">Settings</h1>
      ${tabs}
      <div class="set-split">
        <nav class="set-nav">${entries.map((e) => `<button class="${e === cur ? 'active' : ''}" data-ssec="${e.id}"><span>${e.icon}</span>${esc(e.title)}</button>`).join('')}</nav>
        <div class="set-pane">${cur.html}</div>
      </div>`;
  } else {
    content.innerHTML = `
    <h1 class="page-title">Settings</h1>
    ${tabs}
    <p class="page-sub">${adv ? 'Every option there is. The defaults are fine for most people. Everything saves automatically' : 'The everyday options. Everything saves automatically'}</p>
    <div class="chips set-jump">${sections.map(({ sec }) => `<button class="chip" data-jump="set-${sec.id}">${sec.icon} ${esc(sec.title)}</button>`).join('')}</div>
    ${sections.map(secHtml).join('')}
    ${shortcutsHtml}
    ${aboutHtml}`;
  }
}

// What "Reset section" puts back: every option in it, except text you typed in yourself
const sectionKeys = (sec) => [...sec.rows.filter((r) => r.key && r.type !== 'text').map((r) => r.key), ...(sec.extra || [])];

async function saveSetting(key, value) {
  prefs.settings[key] = value; // instant feedback
  applyTheme(prefs.settings);
  prefs = await window.api.setSetting(key, value);
  applyTheme(prefs.settings);
  updateNav();
  sfx.refresh();
}

// Build an Electron accelerator ("Control+Alt+Space") from a key event; null until a real key is pressed
function toAccelerator(e) {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return null;
  const c = e.code;
  let key = null;
  if (/^Key[A-Z]$/.test(c)) key = c.slice(3);
  else if (/^Digit\d$/.test(c)) key = c.slice(5);
  else if (/^F\d{1,2}$/.test(c)) key = c;
  else key = { Space: 'Space', Enter: 'Return', Tab: 'Tab', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Backquote: '`', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Insert: 'Insert', Delete: 'Delete' }[c] || null;
  if (!key) return null;
  const mods = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super'].filter(Boolean);
  if (!mods.length && !/^F\d/.test(key)) return null; // a global shortcut needs a modifier (or an F-key)
  return [...mods, key].join('+');
}

let recordingHotkey = false;
function recordHotkey(btn) {
  const which = btn.dataset.hotkey;
  if (recordingHotkey) return;
  recordingHotkey = true;
  const old = btn.textContent;
  btn.textContent = 'Press the new shortcut…  (Esc to cancel)';
  btn.classList.add('recording');
  const finish = () => { recordingHotkey = false; window.removeEventListener('keydown', onKey, true); btn.classList.remove('recording'); };
  async function onKey(e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') { finish(); btn.textContent = old; return; }
    const accel = toAccelerator(e);
    if (!accel) return;
    finish();
    const r = await window.api.setHotkey(accel, which);
    if (r.ok) { prefs = r.prefs; toast(`Shortcut set to ${prettyAccel(accel)}`); } else toast(`Couldn't use ${prettyAccel(accel)}. Something else already uses it.`, true);
    render();
  }
  window.addEventListener('keydown', onKey, true);
}

function confirmClick(btn, run) {
  if (btn.dataset.armed) { clearTimeout(Number(btn.dataset.armed)); delete btn.dataset.armed; return run(); }
  const text = btn.textContent;
  btn.textContent = 'Click again to confirm';
  btn.classList.add('armed');
  btn.dataset.armed = String(setTimeout(() => { delete btn.dataset.armed; btn.textContent = text; btn.classList.remove('armed'); }, 3000));
}

// Settings → Game overlay → Games: a tick for each game, and a layout of its own if wanted
function overlayGamesHtml(pick) {
  const games = items.filter((i) => i.type === 'game').sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  if (!games.length) return '<small class="muted-line">No games found yet.</small>';
  const own = prefs.overlayCustom || [];
  return `<div class="ovg-list">${games.map((g) => `<div class="ovg-row"><label><input type="checkbox" data-ovgame="${esc(g.id)}"${!pick.length || pick.includes(g.id) ? ' checked' : ''}> ${esc(nameOf(g))}</label>
    <button class="btn small" data-ovedit="${esc(g.id)}">${own.includes(g.id) ? 'Edit its layout' : 'Own layout…'}</button>${own.includes(g.id) ? `<button class="btn small" data-ovreset="${esc(g.id)}" title="Use the layout every game uses">Use default</button>` : ''}</div>`).join('')}</div>`;
}

const SETTING_ACTIONS = {
  rescan: async (b) => { b.textContent = 'Scanning…'; await refresh(true); toast('Library refreshed'); renderSettings(); },
  checkUpdate: async (b) => {
    b.textContent = 'Checking…';
    const r = await window.api.checkUpdate();
    b.textContent = 'Check now';
    if (!r.configured) return toast('No GitHub repository is set for this build', true);
    if (r.error) return toast('Could not reach GitHub. Try again later', true);
    if (r.newer) { toast(`Nexus ${r.latest} is available. Opening the page…`); window.api.openExternal(r.url); }
    else toast(`You're up to date (${r.current})`);
  },
  previewBadge: () => window.api.previewBadge(),
  unhide: async () => { apply(await window.api.setPref('unhideAll')); toast('Hidden items restored'); },
  export: async () => { if (await window.api.exportData()) toast('Backup saved'); },
  exportSettings: async () => { if (await window.api.exportData(true)) toast('Settings saved'); },
  restart: () => window.api.restart(),
  import: async () => {
    try { const lib = await window.api.importData(); if (lib) { apply(lib); applyTheme(prefs.settings); updateNav(); toast('Restored'); } }
    catch (err) { toast(String(err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), true); }
  },
  clearCache: async () => { toast('Clearing… covers will download again'); apply(await window.api.clearCache()); },
  resetPlaytime: async () => { prefs = await window.api.resetPlaytime(); toast('Playtime reset'); render(); },
  resetSettings: async () => { prefs = await window.api.resetSettings(); applyTheme(prefs.settings); updateNav(); toast('Settings reset'); render(); },
  openFolder: () => window.api.openDataFolder(),
  editOverlay: () => window.api.overlayEdit(),
  editLayout: () => { setView('home'); layEdit(true); },
  resetToday: () => window.api.overlayResetToday(),
  shellEnable: async () => {
    try {
      const r = await window.api.shellEnable();
      if (r.ok) toast('Done. Nexus will be your desktop the next time you sign in.');
    } catch (err) { toast(String(err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), true); }
    refreshShellInfo();
    renderSettings();
  },
  shellDisable: async () => {
    try { await window.api.shellDisable(); toast('The Windows desktop is back from your next sign-in.'); }
    catch (err) { toast(String(err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), true); }
    renderSettings();
  },
  windowsDesktop: () => window.api.windowsDesktop(),
  welcome: () => showWelcome(),
  whatsNew: async () => showSetup(await window.api.whatsNew(true)),
};

function initSettingsUi() {
  content.addEventListener('click', async (e) => {
    if (view !== 'settings' || query) return;
    const t = e.target;
    const tab = t.closest('[data-stab]');
    if (tab) { settingsFind = ''; await saveSetting('settingsView', tab.dataset.stab); renderSettings(); content.scrollTop = 0; return; }
    const lvl = t.closest('[data-fxlevel]');
    if (lvl) {
      const on = FX_LEVELS[lvl.dataset.fxlevel];
      if (!on) return;
      for (const k of FX_KEYS) if ((prefs.settings[k] !== false) !== on.includes(k)) await saveSetting(k, on.includes(k));
      return render();
    }
    if (t.closest('[data-fxmore]')) { fxMore = !fxMore; return render(); }
    const rs = t.closest('[data-secreset]');
    if (rs) {
      return confirmClick(rs, async () => {
        const sec = SETTINGS_SCHEMA.find((x) => x.id === rs.dataset.secreset);
        prefs = await window.api.resetSettingKeys(sectionKeys(sec));
        applyTheme(prefs.settings); updateNav(); sfx.refresh(); render();
        toast(`${sec.title} is back to its defaults`);
      });
    }
    const ssec = t.closest('[data-ssec]');
    if (ssec) { settingsSec = ssec.dataset.ssec; renderSettings(); content.scrollTop = 0; return; }
    const jump = t.closest('[data-jump]');
    if (jump) { const el = document.getElementById(jump.dataset.jump); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const sw = t.closest('button.switch[data-set]');
    if (sw) { await saveSetting(sw.dataset.set, !prefs.settings[sw.dataset.set]); return render(); }
    const th = t.closest('[data-theme-pick]');
    if (th) { await saveSetting('theme', th.dataset.themePick); return render(); }
    const ac = t.closest('[data-accent-pick]');
    if (ac) { await saveSetting('accent', ac.dataset.accentPick); return render(); }
    const hk = t.closest('[data-hotkey]');
    if (hk) return recordHotkey(hk);
    const ove = t.closest('[data-ovedit]');
    if (ove) return window.api.overlayEdit(ove.dataset.ovedit);
    const ovr = t.closest('[data-ovreset]');
    if (ovr) { prefs = await window.api.overlayResetLayout(ovr.dataset.ovreset); return render(); }
    const act = t.closest('[data-sact]');
    if (act && !act.disabled) {
      const run = () => SETTING_ACTIONS[act.dataset.sact](act);
      return act.hasAttribute('data-confirm') ? confirmClick(act, run) : run();
    }
  });

  // Esc in the search box clears it (elsewhere Esc hides Nexus)
  content.addEventListener('keydown', (e) => {
    if (e.target.id === 'setFind' && e.key === 'Escape' && settingsFind) { e.stopPropagation(); settingsFind = ''; renderSettings(); $('#setFind').focus(); }
  });
  // Sliders and colour pickers preview live while dragging, and save when released
  content.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'setFind') {
      const was = !!settingsFind.trim(), at = t.selectionStart;
      settingsFind = t.value;
      const box = $('#setFound');
      if (was && box && settingsFind.trim()) box.innerHTML = settingsFound(prefs.settings); // the box you type in stays as it is
      else { renderSettings(); const f = $('#setFind'); f.focus(); f.setSelectionRange(at, at); }
      return;
    }
    if (view !== 'settings' || !t.matches('input[data-set]')) return;
    const key = t.dataset.set;
    const v = t.type === 'range' ? Number(t.value) : t.value;
    const row = SETTINGS_SCHEMA.flatMap((s) => s.rows).find((r) => r.key === key);
    const lbl = $(`[data-range-for="${key}"]`);
    if (lbl && row) lbl.textContent = `${v}${row.unit}`;
    if (key !== 'uiScale') { prefs.settings[key] = v; applyTheme(prefs.settings); } // zoom is applied once on release
  });
  content.addEventListener('change', async (e) => {
    const t = e.target;
    if (view === 'settings' && t.matches('[data-ovgame]')) {
      // every game ticked is saved as "all games", so games added later get the overlay too
      const boxes = $$('[data-ovgame]', content), ids = boxes.filter((b) => b.checked).map((b) => b.dataset.ovgame);
      if (!ids.length) { t.checked = true; return toast('Keep at least one game, or switch the overlay off above'); }
      return saveSetting('overlayGames', ids.length === boxes.length ? [] : ids);
    }
    if (view !== 'settings' || !t.matches('[data-set]') || t.matches('button')) return;
    const key = t.dataset.set;
    await saveSetting(key, t.type === 'range' ? Number(t.value) : t.value);
    if (t.tagName === 'SELECT' || t.type === 'color') render();
  });
}
