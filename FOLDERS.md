# What is in this folder

## The three Nexus folders (in Downloads)

| Folder | What it is |
| --- | --- |
| `testi/` | This one: where the code is edited and built. `npm run dist` puts the new app in `dist/`. |
| `Nexus/` | The app you actually run (Windows startup and the shortcuts point here). To update it: close Nexus, run `npm run dist` here, then double-click `Nexus/Update Nexus.bat`. |
| `Nexus-Github/` | The old hand-made upload copy. No longer needed: this folder is now connected to GitHub itself (see `CLAUDE.md` → GitHub). |

Nexus is an Electron app: one **main process** (`main.js`, runs in the background and does the real work) and one **interface** (`renderer/`, the pages you see). They talk through `src/preload.js`.

## Top level

| Path | What it does |
| --- | --- |
| `main.js` | The brain. Creates the windows, tray icon and hotkeys, launches games, and answers requests from the interface. |
| `src/` | Everything the main process uses: finding games, tracking playtime, saving data (details below). |
| `renderer/` | The interface you see: pages, styles, sounds (details below). |
| `shared/` | Data used by both sides: gacha reset times (`gacha-data.js`), Overwatch roles/heroes (`ow-data.js`), and the "What's new" text for each version (`release-notes.js`). |
| `assets/` | The logo (`logo.svg`, `icon.png`, `tray.png`) and `sounds/` (the sidebar hover sounds, already trimmed and level-matched). |
| `.github/workflows/main.yml` | Builds the Windows installer and Linux packages on GitHub: by hand from the Actions tab, or when you push a tag like `v1.3.0` (which also makes the GitHub release). |
| `package.json` | App name, version, GitHub repo, and installer settings. Change `version` here before each release. |
| `scripts/` | `check-version.js`, which runs before every build and checks the release notes exist for the version, `test-batteries.js`, which checks how device reports are read, and `test-covers.js`, which checks the rules for choosing covers (both: `npm test`). |
| `package-lock.json` | Exact versions of the libraries. Don't edit by hand. |
| `README.md` | The public description of Nexus for GitHub. |
| `FOLDERS.md` | This file. |
| `HANDOFF.md` | Personal notes for me. Never published (listed in `.gitignore`). Partly out of date; `CLAUDE.md` is the current guide. |
| `CLAUDE.md` | How the project works, how to build and test it, and what never to do. Read automatically by Claude Code. Kept on this PC only (listed in `.git/info/exclude`), since it names local folders and accounts. |

## Folders you can ignore (made by tools, not published)

| Path | What it is |
| --- | --- |
| `node_modules/` | Downloaded libraries. Recreated by `npm install`; safe to delete. |
| `dist/` | The build output (installer and runnable app). Recreated by `npm run dist`. |
| `.git/` | Git history. |

## `src/`: the main process helpers

| File | What it does |
| --- | --- |
| `scanner.js` | Finds installed games and apps: Steam, Epic, Battle.net, HoYoPlay, Wuthering Waves, EA app, Start Menu and Store apps. Roblox and Minecraft are moved to Games here. |
| `store.js` | Saves and loads your library, favourites, playtime and settings (`library.json` in the Nexus data folder). |
| `tracker.js` | Counts playtime while a game's process is running. |
| `launch-watch.js` | Watches the game's window and sound so the launch cover knows when the game is ready. |
| `launcher-press.js` | Presses "Start" in launchers that need it (Wuthering Waves). |
| `ps.js` | Runs the hidden PowerShell helpers, and holds the C# they share (window tricks, the running-programs list, the game-sound meter). The C# is compiled once into `helpers\` in the data folder. |
| `bnet.js` | Starts Overwatch and other Blizzard games through Battle.net. |
| `updates.js` | Shows game update progress during launch. |
| `release-check.js` | Asks GitHub whether a newer Nexus release exists. |
| `steam-local.js` | Reads Steam's own files on this PC: total hours per game and achievements. No login or key needed. |
| `lifetime.js` | Works out total hours per game (Steam, your Overwatch profile, or a number typed in) and loads achievements. |
| `info.js` | Looks up covers, screenshots and descriptions for games. |
| `icons.js`, `extract-icons.ps1` | Pull app icons out of programs. |
| `store-apps.ps1` | Lists Microsoft Store apps (Roblox, Minecraft, Game Pass). |
| `feeds.js` | Game news and the Barça page data. |
| `clips.js` | Medal clips and screenshots: finds the Medal folder and lists `Clips\<game>` and `Screenshots\<game>` with their thumbnails. Makes copies Chromium can show, with Medal's own ffmpeg: HEVC converted to H.264 (on the GPU when it can), extra audio tracks dropped. Kept in `clip-cache`, 2 GB at most. |
| `gacha-banners.js` | The current and next gacha banners: Star Rail and Zenless from ennead.cc's calendar, Genshin and Wuthering Waves from the fandom wikis (banner list page, then each banner's infobox). Refreshed every 3 hours and kept in `library.json` (`gachaBanners`). |
| `game-updates.js` | Which games have an update waiting: Steam's manifests, Battle.net's `.build.info` against Blizzard's version list, HoYoPlay's and Kuro's current versions against the installed ones. || `overwatch.js` | Overwatch career stats from the public stats site. |
| `overlay.js`, `overlay-preload.js` | The in-game overlay window. |
| `media.js` | Reads the currently playing song for the overlay. |
| `pc-stats.js` | CPU, GPU and RAM use for the overlay. |
| `batteries.js` | Batteries of controllers, headsets and mice for the overlay. One small provider for each way a device can tell its battery. |
| `native-devices.js` | The Windows (C#) side of both: graphics card use and the device reports. |
| `shell-mode.js` | The optional "Nexus as the Windows desktop" setting. |
| `starter-tags.js` | Default tags suggested for new games. |
| `linux.js` | All Linux support in one place (Steam, Heroic, Lutris, `.desktop` apps, playtime, music). |
| `preload.js` | The safe bridge between the main process and the interface. |

## `renderer/`: the interface

| Path | What it does |
| --- | --- |
| `index.html` | The main window. Loads the styles and scripts below. |
| `overlay.html` | The in-game overlay page. |
| `toast.html` | The small popup window (badges, reminders). |
| `css/app.css` | All styling for the main window in one file. |
| `js/` | The scripts, one per feature (below). |

Scripts in `renderer/js/`:

| File | Feature |
| --- | --- |
| `app.js` | The library, search, game pages and menus. Starts everything else. |
| `util.js`, `theme.js` | Shared helpers, colours and themes. |
| `settings-ui.js` | The Settings page. |
| `stats.js` | Playtime charts and the Stats page. |
| `advancements.js` | All the advancements (tiers, secret ones, per-game ones) and how they are drawn. |
| `lifetime-ui.js` | Total hours and Steam achievements on a game's page. |
| `onboarding.js` | The welcome guide (first run) and the setup tour with "What's new" (after an update). |
| `gacha-ui.js` | The gacha helper page: game tabs, current and next banners, stamina and pity, the "good to know" info and links. |
| `ow-ui.js` | The Overwatch match log and statistics page. |
| `clips-ui.js` | The Clips page and the clips strip on a game's page. || `barca.js`, `news.js` | The Barça page and the news page. |
| `picker.js` | "What should I play". |
| `bigscreen.js` | Controller and big-screen mode. |
| `tips.js`, `tips-more.js` | Loading-screen tips and mini challenges. |
| `tags.js` | Game tags. |
| `sound.js`, `fx-v6.js` | Sound effects and visual effects. |
| `overlay.js` | The script for `overlay.html`. |
| `widgets.js` | The list of every block a page is made of: name, icon, sizes, and whether it can be on more than one page. |
| `layout-edit.js` | "Customise the layout": move, resize, remove and add the blocks of a page, and reorder the sidebar. |

## Releasing a new version

1. Change `version` in `package.json` (for example `1.2.3`) and add an entry with the same number in `shared/release-notes.js`. That one number is used everywhere: the installer name (`Nexus Setup 1.2.3.exe`), the exe's Properties, Settings > About and the update check. The build stops with a message if the notes entry is missing.
2. Close Nexus, run `npm run dist`, then run `Nexus/Update Nexus.bat`.
3. Commit and push from this folder (it is connected to github.com/remukanava123/Nexus), then push a tag with a `v` in front (`git tag v1.2.3`, `git push origin v1.2.3`). GitHub Actions builds the installer and the Linux packages and creates the release with them attached. (Or create the release by hand and attach `dist/Nexus Setup 1.2.3.exe`.)

## Where things go

- New interface feature: add a script in `renderer/js/` and one `<script>` line in `renderer/index.html`.
- New place to look for games: add a `scan...` function in `src/scanner.js`.
- New setting: add a default in `src/store.js` and a row in `renderer/js/settings-ui.js` (add its key to `ADVANCED_ROWS` there if it belongs on the Advanced tab). Appearance settings usually become a `data-` attribute or class on `<body>` in `renderer/js/theme.js`, styled at the end of `renderer/css/app.css`.
- Anything that needs PowerShell: start it with `ps.run()` from `src/ps.js`, and put any C# into `NATIVE` there rather than calling `Add-Type` in a script.
