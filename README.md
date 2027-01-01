# Nexus

> Made by Claude (Anthropic's AI assistant), written and tested with Claude Code.

A game and app launcher for Windows and Linux (Fedora, Bazzite), built with Electron. Nexus finds your games from Steam, Epic, Battle.net, HoYoPlay and Kuro, plus your installed apps and favourite websites, and puts them in one place.

## Features

- **Library:** games, apps and websites in one searchable view, with covers, descriptions and screenshots.
- **Tags and filters:** per-game tags (Playing, Finished, Co-op and so on), with starter tags added for games it recognises.
- **Playtime tracking:** counts hours for anything it sees running, including games started elsewhere. It checks every 3 seconds and can see most games that run as administrator, so elevated games such as Star Rail are tracked by their real path. Custom games added as a shortcut (`.lnk`, or a Steam `.url`) are tracked through the program the shortcut points to, and a game whose launcher starts a different exe in the same folder (Roblox, for example) still counts.
- **Total hours:** games show hours played in total, for example "632h played, 43h in Nexus". Steam hours are read from Steam's own files on your PC (no login). Overwatch hours come from your public career profile (set your BattleTag in Settings). Epic, EA, HoYoPlay, Kuro and Battle.net don't share their playtime, so for those you can type your hours in on the game's page. **Settings → Playtime → Hours to show** switches between your real total, only the hours Nexus counted, or both. Advancements always count your real total.
- **Steam achievements:** a game's page shows how many you have unlocked, your rarest ones, the most recent, and what is still locked, all read from Steam's local files.
- **Stats and advancements:** charts, per-game stats and over 120 advancements in tiers with rarity, progress bars and a few secret ones, plus a Steam-style popup with a sound when you unlock one.
- **Welcome guide and update notes:** a short first-run setup, a Basic and an Advanced settings tab, an "Update available" banner on Home that downloads and runs the new installer from your GitHub release (installed copy only; other copies open the download page), and a short setup tour with "What's new" shown once after each update (Settings → Data & maintenance shows it again).
- **Gacha tools:** one tab per game (Honkai: Star Rail, Wuthering Waves, Genshin Impact, Zenless Zone Zero) with the **current and next banners** (featured characters, art, dates and countdowns, read from public sources: a game calendar for Star Rail and Zenless, the community wikis for Genshin and Wuthering Waves), reset timers, a stamina tracker, pity counters, a pull planner, and the things people look up: pull rates, pity rules, currencies, server times and links to the wiki, official site, codes and searches for tier lists, builds and maps. Genshin and Wuthering Waves give dates only, so their countdowns are close, not exact.
- **News:** patch notes and announcements for your games. "Choose games" picks which ones the page shows.
- **Update labels:** games with an update waiting get an **Update** label and their own row at the top of the Games page. Steam games (once Steam has noticed the update), Battle.net games (the build in the game folder against Blizzard's public version list), Honkai: Star Rail, Genshin Impact, Zenless Zone Zero and Wuthering Waves (installed version against the current one). Epic and EA keep this behind a login, so they aren't checked.- **Clips:** the clips and screenshots you saved with Medal, on a Clips page and on each game's page. Hover to preview; click to play it in Nexus's own player (pause, seek, volume, speed, repeat, frame steps, full screen, previous and next; Space, arrows, J/L, M, F, [ and ]). The ⋯ button opens it in Medal, in your own video player, or shows it in its folder. Clips Medal recorded in HEVC (H.265) or with several audio tracks get a copy that plays the first time you open them (a few seconds with an NVIDIA, AMD or Intel graphics card; kept in Nexus's `clip-cache` folder, 2 GB at most).
- **Barça tab:** fixtures, results, tables, squad and news for FC Barcelona (La Liga, Champions League, Copa del Rey, Supercopa).
- **Launch cover:** while a game starts, Nexus shows a full-screen cover with the game's art, a progress bar and tips, lore and trivia. It fades once the game window has settled (stopped resizing, steady title) and the game itself plays sound (its own processes in the Windows volume mixer; a launcher's music doesn't count), then brings the game to the front. A quiet game counts after 5 seconds when it fills the screen or has the keyboard, 8 seconds otherwise. A game that runs in a smaller window counts once that window has stood still for 10 seconds.
- **Popups during a launch:** if a dialog box opens (an error, "install the anti-cheat service?") or a launcher or store window stays up (a login, Steam's shader prompt), Nexus steps aside at once so you can answer it, then goes behind the game when it opens.
- **Always on top while launching:** the cover is fullscreen and sits above the taskbar, pop-ups and any newly opened windows until it fades, and keeps putting itself back on top if something is pushed over it. (Windows' own UAC prompt and system toasts live on a layer no app can cover.) **Hide Nexus now** or Esc always lets you out.
- **Launchers pressed for you:**
  - **Wuthering Waves:** Nexus opens the launcher and presses its main button through Windows UI Automation. It presses a button that says Start, Play, Launch (or a translation, or Play Now / Launch Game and so on). A greyed-out Start button (the launcher still checking its files) is waited for, for up to 10 minutes. Nexus never presses Install, Continue, Accept or Download (and Update only with the setting below), so those are left to you: Nexus steps aside, brings the launcher forward and sends a notification, but keeps watching, and presses Start as soon as the launcher shows it.
  - **Battle.net (Overwatch and other Blizzard games):** Battle.net ignores the "launch" command while it is still starting, so Nexus opens it, waits until it is logged in, and then sends the command to the running copy. If Battle.net is waiting for you to log in, Nexus steps aside so you can, sends a notification, and starts the game as soon as you have logged in (it waits up to 15 minutes for that). Clicking Play again while it waits doesn't start a second wait.
  - **Other launchers:** add an `autoPress` entry to a custom game in `library.json` (`proc` = the launcher's process name; `cls` is optional, and `start` defaults to the launch words above).
- **Game updates during launch:** if a game or its launcher needs an update, the cover says **Installing an update** with how much, how fast and how long is left.
  - **Steam:** exact numbers from the game's manifest (GB done of GB total, MB/s, time left).
  - **Wuthering Waves:** Nexus presses the launcher's Update button (setting: *Install game updates when launching*) and shows the launcher's own progress text.
  - **Others (Battle.net, HoYoPlay, Epic):** their progress isn't readable, so the cover shows how much your PC has downloaded since the launch and how fast. It's the whole machine's traffic and says so.
  - Install and Download buttons are never pressed, and an update never counts as a "normal" launch time.
- **While a game is running (setting, three modes):** games always get the cover and the fade, whatever "Fade Nexus away after launching apps and sites" says. Then:
  - **Stay behind the game** (default): see below.
  - **Stay on top, nearly invisible:** Nexus fades to 1% opacity and stays above the game, click-through, so your clicks and keys go to the game. When the game closes or crashes, Nexus fades back to solid and takes focus. This is also what *Stay behind* becomes when "Always on top" is on, since nothing can be behind an always-on-top window. A see-through window over an exclusive-fullscreen game can cost a little performance, so use *behind* if you notice that.
- **Stay behind the game:** Nexus never closes or hides itself after a launch. The cover fades to invisible (clicks go straight through it), the game is raised, and Nexus slips in directly behind it in the window order, even if Windows refuses to give the game focus (elevated games like Star Rail). About 5 seconds later Nexus is solid again back there, fullscreen, so quitting or alt-tabbing lands on Nexus, never your desktop. The playtime tracker notices the game closing within a few seconds and Nexus comes back. Nothing extra runs while you play; only when tracking is off, or the tracker can't recognise the game, does a slow window check stand in.
- **Apps and sites** (setting *Step behind apps and sites you launch*): Nexus fades out, waits for the app's window (up to 8 s), goes behind it and turns solid again about 5 s later. Not locked.
- **Hide Nexus now / Esc / giving up waiting:** the same step-behind, to the back of the window stack.
- **During the launch cover** nothing underneath can be clicked or typed into.
- **Come back when the game closes:** when you quit a game, Nexus returns fullscreen on its own so you never see the desktop (settings: *Come back when the game closes*, *Come back fullscreen*).
- **Skip the admin prompt, per game:** on a game's page, *Skip the Windows admin prompt* starts it through Windows' `RunAsInvoker` switch, so no UAC prompt appears and the game runs without admin rights. Star Rail started fine this way; some games or anti-cheats may need admin, so turn it off if one won't start.
- **Nexus as your desktop (optional):** sign in straight to Nexus with no wallpaper, taskbar or Start menu. See below.
- **Your own layout:** switch on Settings → Layout & sidebar → Customise the layout, then press the arrows button in the sidebar. Drag any block anywhere, resize it from any edge or corner, remove it, or bring in blocks from other pages with + Add, and reorder the sidebar. Everything snaps into place, and each page (or everything) can be reset.
- **Game overlay:** pick the games it shows on (Settings → Game overlay → Games with the overlay), and give any game its own layout: which widgets, where and how big. The sound bars follow only the app playing the music (Spotify, the browser...), never the game. A full-screen, click-through layer with widgets you place yourself (Settings → Game overlay → Edit overlay layout, or Ctrl + Alt + Shift + O (both shortcuts can be changed there): drag to move, scroll to resize, tick widgets on or off, per-widget size and opacity). Widgets: music (cover, spinning CD, live sound bars, progress; the cover is looked up by song name when the player gives none, as YouTube often does), today's competitive record (W-L-D, win rate, streak, a break warning after 3 losses), last 5 games, Overwatch career (rank, win rate, KDA, top heroes; set your BattleTag, profile must be public), session timer, role progress today and clock. Ctrl + Alt + O shows or hides it. Results come from the Overwatch page (or automatically from your stats, experimental). A "role progress today" widget adds up your rank progress per role. Exclusive-fullscreen games can hide it.
- **Overlay extras:** CPU, GPU (NVIDIA, AMD and Intel) and RAM use, and the batteries of PlayStation controllers, wireless Xbox controllers, and Bluetooth headsets, mice and controllers that tell Windows theirs. Devices with their own USB dongle mostly don't, and those are left out rather than guessed. A sleek look by default, or the full one with big cards. Wins, losses and ranks only show in Overwatch.
- **Overwatch page:** a competitive match log with statistics: record, win rate, streaks, win rate by hero, role, map and map type, rolling trend, rank progress in percent per role, games per day, best times of day and weekdays, after-win vs after-loss win rate, session stats, fun facts, a career card from the public stats site, and an editable history. Results are typed in on the page, or (experimental, Settings → Game overlay) automatically from your stats, which also fills in the hero. Maps can't be detected, so add them in the history.
- **Big-screen mode:** a fullscreen, controller-friendly view of your library.
- **Tray and startup:** can start with Windows (always in a normal window, or hidden in the tray), remembers its size and place, and keeps running in the tray when you close or minimise it.
- **Customisation:** almost everything you see can be changed in Settings (a Basic and an Advanced tab):
  - **Look:** themes, accent colour, font, corner roundness, interface size, density, page background and how strong it is, blur.
  - **Covers:** size, shape (tall, square or wide), the space between them, what happens when you point at one (lift, zoom, glow or just an outline), and what shows underneath (hours, when you last played, the launcher, or nothing). The launcher badge, favourite star, "Playing" label and titles can each be hidden.
  - **Names:** right-click any game or app → **Rename…** to show your own name for it. Covers, news and tips still use the real name.
  - **Sidebar:** icons and names, or a narrow icons-only bar; colourful icons or all in your accent colour; hide Apps, Websites, Favourites, Stats, News, Clips or Barça.
  - **Hours:** your real total, only Nexus's hours, or both; shown as "12.5h" or "12h 30m"; weeks starting on Monday or Sunday.
  - **Home page:** each section on or off, and how many games per row.
  - **Search:** whether it also finds apps and websites.
  - **Launching:** the full-screen cover, its tips and its background art, confetti, the fade, what Nexus does while a game runs, and when it counts the game as ready.
  - **Popups:** advancement popups on or off, which corner they appear in, and for how long.
  - **Sound and motion:** interface sounds, hover sounds, volume, the startup animation and every animation (animations also calm down when Windows' "Animation effects" is off).

## Shortcuts

| Key | Action |
| --- | --- |
| Ctrl + Alt + Space (default, changeable in Settings) | Show or hide Nexus from anywhere |
| F11 | Big-screen mode |
| Ctrl + R | Pick a game for me |
| Enter | Launch the top search result |
| Esc | Close or go back |
| Just start typing | Search |

## Nexus as your Windows desktop

Settings → "Nexus as your desktop" → **Set up…** makes Nexus the Windows shell for your user account (a per-user registry setting, no admin needed). From your next sign-in Nexus opens fullscreen instead of Explorer: no wallpaper, taskbar or Start menu.

- Nexus starts your usual startup apps (Run keys and Startup folders, except ones turned off in Task Manager) for you, since Explorer normally does that.
- When a game closes, Nexus comes back automatically.
- The sidebar gets a **Windows desktop** button (and so does the tray menu) that starts the taskbar and Start menu for the session. Closing the Nexus window offers the same.
- Quitting Nexus brings the normal desktop back. If the exe is moved or deleted, Windows falls back to the normal desktop too.
- Windows notifications and the taskbar tray need the desktop, so they only appear after you switch to it.

**Undo it:** Settings → **Restore Windows desktop**. If you can't reach Settings, press Ctrl + Shift + Esc, choose *Run new task*, and run `"<path to Nexus.exe>" --restore-shell`, then sign out and back in. Windows' own recovery works too: the setting is `Shell` under `HKCU\Software\Microsoft\Windows NT\CurrentVersion\Winlogon`, and deleting that value restores the normal desktop.

## Linux (Fedora, Bazzite and other distros)

Nexus also runs on Linux. It was written on Windows, and the Linux side has **not been tested on a real Fedora or Bazzite install yet**, so please open an issue if something is off.

**Install**
- **Bazzite (or any immutable distro):** download the `.AppImage` from the releases page, make it executable (`chmod +x Nexus-*.AppImage`) and run it, or add it with Gear Lever from Flathub. Nothing is layered onto the system.
- **Fedora Workstation:** `sudo dnf install ./nexus-*.rpm`, or use the AppImage.
- **From source:** `npm install`, then `npm start`. Build packages with `npm run dist:linux`.

**What Nexus finds**
- Steam games (native and Flatpak Steam, including extra library folders)
- Epic and GOG games installed through Heroic (native and Flatpak)
- Lutris games (if the `lutris` command is available)
- Installed apps and native games from your `.desktop` entries, including Flatpaks. Entries in the *Game* category count as games.

**What works the same:** playtime tracking and stats (read from the running processes, Proton games included), tags, favourites, the gacha helper, news, Barça, the Overwatch page, the launch cover with tips, big-screen mode, the tray and starting with your session.

**What is different**
- The launch cover waits for the game's process and then gives it about ten more seconds. It cannot see the game's window or its sound on Linux, so raise *Extra wait before fading* if it goes too early.
- Nexus cannot slot itself behind a game, so it minimises instead and comes back when the game closes.
- The overlay reads the current song from any MPRIS player (Spotify, browsers, VLC...) using `gdbus`, which comes with Fedora and Bazzite. The sound bars are decorative. On Wayland a click-through overlay over an exclusive-fullscreen game is not possible; use borderless windowed mode.
- The global shortcut uses the desktop portal on Wayland. KDE Plasma and recent GNOME ask you to approve it once.
- Windows-only features are hidden: Battle.net, HoYoPlay and Wuthering Waves launcher handling, "Nexus as your desktop", the admin-prompt switch, and launcher update progress (Steam update progress still works).

## Running from source

```bash
npm install
npm start
```

## Building the exe

```bash
npm run dist
```

This produces a Windows installer in the `dist` folder. On Windows, `electron-builder` needs `powershell.exe` on your PATH. If the build fails with `spawn powershell.exe ENOENT`, add `C:\Windows\System32\WindowsPowerShell\v1.0` and `C:\Windows\System32` to PATH first.

## Where your data lives

Nexus keeps its files in `%APPDATA%\Nexus` (Settings → Data folder opens it). Your library, favourites, playtime, tags, names, gacha progress, Overwatch matches and settings are in `library.json`. Settings → Back up your data exports all of that (not the downloaded covers), and Restore brings all of it back.

- Every successful start leaves a copy in `library.last-good.json`. If `library.json` is ever damaged (a crash or power cut while it was being written), Nexus keeps the damaged file as `library.damaged-<time>.json` and carries on from the last good copy instead of starting over.
- `helpers\` holds a small compiled helper (`nexus-native-*.dll`) that Nexus builds on first start. It is rebuilt automatically when Nexus updates, and is safe to delete.

## Project layout

| Path | What it is |
| --- | --- |
| `main.js` | Electron main process: windows, tray, launching, IPC |
| `src/` | Scanner, playtime tracker, store, feeds (news and Barça data), cover lookup, preload bridge, and `ps.js` (the Windows helper all PowerShell work goes through) |
| `shared/gacha-data.js` | Gacha resets, stamina and banner maths |
| `renderer/` | The interface: pages (`index.html`), `css/`, and one script per feature in `js/` |

See [FOLDERS.md](FOLDERS.md) for a file-by-file guide.

## Notes

- Low resource mode (Settings → Data & maintenance) turns off graphics acceleration to save memory. Nexus also stops all animation while it is hidden or behind a game.
- Games that require administrator rights show a Windows UAC prompt when launched (unless you tick *Skip the Windows admin prompt* on the game's page).
- Nexus's Windows helpers (the playtime tracker, the launch watcher, the window tricks) share one small C# helper that is compiled once into the data folder, instead of being compiled again every time a helper starts.
- Barça and news data come from public sources (ESPN, BBC Sport, BarcaBlog, Google News, HoYoPlay, Steam news) and are cached locally, so the pages need internet only the first time.



