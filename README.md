# Duolingo Helper

A lightweight Chrome & Brave Manifest V3 extension that displays Duolingo challenge solutions in a floating side panel—so you can review answers, choose or type them yourself, and avoid losing hearts.

- **No auto-clicking or auto-submitting:** You stay in control of every answer.
- **Zero external network calls:** Runs completely locally in your browser (`storage` + `scripting` on `*.duolingo.com`).
- **No build step required:** Load the `extension/` folder directly in Developer Mode.

## Features

- **Live Challenge & Story Support**
  - **Translations & Word Bank:** Displays full primary translations, accepted alternatives, and numbered word-bank tap order.
  - **Multiple Choice & True/False:** Shows both the 1-based option number (`#1`, `#2`, …) and the option text.
  - **Fill-in-the-Blank / Cloze / Reverse Translation:** Shows individual blank values plus the complete sentence.
  - **Matching Pairs & Listen-Match:** Displays paired items; for audio-only `listenMatch` tiles, numbers the left-column audio buttons top-to-bottom.
  - **Article + Noun (`name`):** Highlights the gender article separately from the noun.
  - **Listening, Speaking, Character Trace & Stories:** Extracts prompts, stroke counts, and story challenge answers.
- **Peek Mode (Blur Until Hover/Click):** Toggle between **Live** (always visible) and **Peek** (blurred until hovered or clicked to reveal per question) for active recall.
- **Shadow DOM Floating Panel:** Style-isolated UI with a draggable header, Left/Right docking, collapsible pill (`Alt+Shift+H`), one-click **Copy**, and Light / Dark / System themes.

## Installation (Chrome / Brave)

1. Clone or download this repository:
   ```bash
   git clone https://github.com/YOUR_USERNAME/Duolingo-Helper.git
   ```
2. Open `brave://extensions` (or `chrome://extensions`).
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the [`extension/`](./extension) directory inside this repo.
5. Open or refresh `https://www.duolingo.com` and start a lesson or story.

## Controls & Shortcuts

- **Toolbar Popup:** Toggle panel visibility, **Peek mode**, non-lesson page visibility, **Panel side** (`Right` / `Left`), **Theme** (`System` / `Light` / `Dark`), or **Reset position**.
- **Panel Header Buttons:**
  - `Live` / `Peek` — Toggle answer blur mode.
  - `↻` — Re-scan the current Duolingo screen.
  - `−` / `+` — Collapse or expand the panel.
- **Keyboard Shortcut:** Press `Alt + Shift + H` on Duolingo to toggle/collapse the panel.

## Repository Structure

```text
Duolingo-Helper/
├── .gitignore
├── LICENSE
├── README.md
├── scripts/
│   ├── generate-icons.ps1          # Regenerates extension PNG icons
│   └── package-extension.ps1       # Builds a release ZIP in dist/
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
        │   ├── main/               # MAIN-world React fiber readers
        │   │   ├── react-fiber.js
        │   │   ├── challenge-extractors.js
        │   │   ├── story-extractors.js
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

Because Duolingo is a React application, internal component props (`__reactFiber$`) are only accessible in the page's `MAIN` execution world, while `chrome.storage` and extension APIs are only accessible in the `ISOLATED` content-script world:

1. `src/content/main/*` runs in `world: "MAIN"`, walks up to React's committed `HostRoot` (`stateNode.current`) to extract the active challenge/story payload, and posts read-only snapshots via `window.postMessage`.
2. `src/content/isolated/*` runs in `world: "ISOLATED"`, listens for updates, renders them inside a Shadow DOM container (`#duolingo-helper-root`), and syncs preferences with `chrome.storage.local` and the popup.
3. `src/background/service-worker.js` injects both script sets into already-open Duolingo tabs when the extension is installed or reloaded.

## Helper Scripts (Windows PowerShell)

- Regenerate extension icons:
  ```powershell
  .\scripts\generate-icons.ps1
  ```
- Create a distributable ZIP archive under `dist/`:
  ```powershell
  .\scripts\package-extension.ps1
  ```

## License

[MIT](./LICENSE)
