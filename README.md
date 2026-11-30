<img src="extension/icons/icon-128.png" width="72" align="right" alt="Duolingo Helper icon" />

# Duolingo Helper

A lightweight Chrome & Brave Manifest V3 extension that displays Duolingo challenge solutions in a floating side panel—with **Speed Mode** (default) and **Study Mode**—so you can fly through reviews or practice recall without losing hearts.

- **Flexible control:** Toggle between automated Speed Mode and manual Study Mode (or disable Auto-answer while keeping Auto-next).
- **Zero external network calls:** Runs completely locally in your browser (`storage` + `scripting` on `*.duolingo.com`).
- **No build step required:** Load the `extension/` folder directly in Developer Mode.

## Modes

### ⚡ Speed Mode (Default)
- Shows the full solution immediately on the side (unblurred).
- **Auto-answer challenges** (toggleable in the panel and popup): automatically selects choices, taps word-bank tokens, fills text/cloze inputs, matches pairs, and clicks **Check**. Turn it off anytime in one click if you prefer selecting answers yourself while keeping Auto-next active.
- Automatically clicks **Continue / Next** once an answer is submitted (`SHOWING` / `BLAMING` feedback banners), on lesson end screens, interstitial/tip splashes, Super upsell dismissals (`No thanks`), and story continue prompts.
- Configurable **Auto-click Next delay** (`150 ms`, `350 ms`, `700 ms`, `1.2 s`) in the popup.

### 📖 Study Mode
- Displays non-spoiling **Study Clues** (word count, starting letter pattern, option count, article length) above a blurred answer card.
- Hover or click the blurred card to reveal the full answer whenever you need to double-check.
- **Manual Continue:** Auto-click Next is disabled so you can read explanations and grammar notes at your own pace.

## Features

- **Live Challenge & Story Support**
  - **Translations & Word Bank:** Full primary translation, accepted alternatives, and numbered word-bank tap order.
  - **Multiple Choice & True/False:** 1-based option index (`#1`, `#2`, …) and option text.
  - **Fill-in-the-Blank / Cloze / Reverse Translation:** Individual blank values plus the complete sentence.
  - **Matching Pairs & Listen-Match:** Paired items with numbered left/right side badges (`#1`, `#2`, …) sorted by top-to-bottom tile position (including audio tiles in `listenMatch`).
  - **Article + Noun (`name`):** Highlights the article badge separately from the noun.
  - **Listening, Speaking & Character Trace:** Extracts prompts and stroke counts.
  - **Stories & Podcast Questions:** Detects story/podcast prompts, interactive choices (`stories-choice`), word-bank tokens, and automatic **Continue** steps.
  - **Math & Chess Courses:** Parses nested `challengeBlob` payloads (choice questions and numeric/text answers) as well as `chessPuzzleInfo` / `fen` turn and move notation in the panel.
- **Shadow DOM Floating Panel:** Style-isolated UI with a mode switcher (`⚡ Speed` / `📖 Study`), draggable header, Left/Right docking, collapsible pill, one-click **Copy**, and Light / Dark / System themes.

## Multiple Tabs

- **Supported per tab:** Each open `duolingo.com` tab runs its own independent React fiber reader, DOM automator (`MAIN` world), and floating Shadow DOM panel (`ISOLATED` world), and installing/reloading the extension injects all open Duolingo tabs concurrently.
- **Shared settings sync:** Preferences (`dh_settings_v2` in `chrome.storage.local` — mode, Auto-answer, delay, docked side, collapsed state, panel coordinates, and theme) sync across every open Duolingo tab and the toolbar popup via `chrome.storage.onChanged`. Changing Speed/Study mode or pausing Auto-answer updates all tabs together.
- **Background tab throttling:** Chromium throttles background timers (`setInterval`, `requestAnimationFrame`, and `sleep` delays) in inactive tabs, so background tabs run more slowly until focused.

## Installation (Chrome / Brave)

1. Clone or download this repository:
   ```bash
   git clone https://github.com/rpxgit/Duolingo-Helper.git
   ```
2. Open `brave://extensions` (or `chrome://extensions`).
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the [`extension/`](./extension) directory inside this repo.
5. Open or refresh `https://www.duolingo.com` and start a lesson or story.

## Controls & Shortcuts

- **Toolbar Popup:** Switch between **Speed** and **Study** modes, tune auto-click delay or study clues/blur, toggle panel visibility, choose **Panel side** (`Right` / `Left`), **Theme** (`System` / `Light` / `Dark`), or **Reset position**.
- **Panel Header & Mode Bar:**
  - `⚡ Speed` / `📖 Study` — Switch modes live mid-lesson.
  - `↻` — Re-scan the current Duolingo screen.
  - `−` / `+` — Collapse or expand the panel.
- **Keyboard Shortcuts on Duolingo:**
  - `Alt + Shift + H` — Collapse/expand or show panel.
  - `Alt + Shift + M` — Toggle between Speed Mode and Study Mode.

## Repository Structure

```text
Duolingo-Helper/
├── .gitignore
├── LICENSE
├── README.md
├── scripts/
│   ├── generate-icons.ps1          # Regenerates extension PNG icons
│   ├── package-extension.ps1       # Builds a release ZIP in dist/
│   └── validate-extension.ps1      # Validates manifest, assets, PNG headers, and worker sync
└── extension/                      # Unpacked MV3 extension root
    ├── manifest.json
    ├── icons/
    │   ├── icon-16.png
    │   ├── icon-48.png
    │   └── icon-128.png
    └── src/
        ├── background/
        │   └── service-worker.js   # Injects scripts into open Duolingo tabs on install/startup
        ├── shared/
        │   └── config.js           # Shared storage key, channel name, and default settings
        ├── content/
        │   ├── main/               # MAIN-world React fiber readers & Speed-mode automation
        │   │   ├── react-fiber.js
        │   │   ├── challenge-extractors.js
        │   │   ├── story-extractors.js
        │   │   ├── auto-advance.js
        │   │   ├── auto-solve.js
        │   │   └── page-reader.js
        │   └── isolated/           # ISOLATED-world Shadow DOM UI
        │       ├── panel-styles.js
        │       ├── panel-renderer.js
        │       └── side-panel.js
        └── popup/
            ├── popup.html
            ├── popup.css
            └── popup.js
```

## Architecture

Because Duolingo is a React application, internal component props (`__reactFiber$`) and React click/state transitions live in the page's `MAIN` execution world, while `chrome.storage` and extension APIs live in the `ISOLATED` content-script world:

1. `src/content/main/*` runs in `world: "MAIN"`, walks up to React's committed `HostRoot` (`stateNode.current`) to extract the active challenge/story payload, posts snapshots via `window.postMessage`, and handles Speed-mode auto-answering and post-answer Continue/Next clicks.
2. `src/content/isolated/*` runs in `world: "ISOLATED"`, listens for updates, renders them inside a Shadow DOM container (`#duolingo-helper-root`), and syncs mode/preferences with `chrome.storage.local` and the popup.
3. `src/background/service-worker.js` injects both script sets into already-open Duolingo tabs when the extension is installed or reloaded.

## Scripts (Windows PowerShell)

- Validate `manifest.json`, icons, and service-worker script sync:
  ```powershell
  .\scripts\validate-extension.ps1
  ```
- Regenerate extension PNG icons:
  ```powershell
  .\scripts\generate-icons.ps1
  ```
- Package `extension/` into `dist/duolingo-helper-v<version>.zip`:
  ```powershell
  .\scripts\package-extension.ps1
  ```

## License

[MIT](./LICENSE)
