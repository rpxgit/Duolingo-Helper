const MAIN_SCRIPTS = [
  "src/content/main/react-fiber.js",
  "src/content/main/challenge-extractors.js",
  "src/content/main/story-extractors.js",
  "src/content/main/auto-advance.js",
  "src/content/main/auto-solve.js",
  "src/content/main/page-reader.js"
];

const ISOLATED_SCRIPTS = [
  "src/shared/config.js",
  "src/content/isolated/panel-styles.js",
  "src/content/isolated/panel-renderer.js",
  "src/content/isolated/side-panel.js"
];

async function injectOpenDuolingoTabs() {
  try {
    const tabs = await chrome.tabs.query({ url: "*://*.duolingo.com/*" });
    for (const tab of tabs) {
      if (tab.id == null) continue;
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          world: "MAIN",
          files: MAIN_SCRIPTS
        });
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          world: "ISOLATED",
          files: ISOLATED_SCRIPTS
        });
      } catch {
        // Skip tabs that cannot be scripted (e.g. discarded or restricted).
      }
    }
  } catch {
    // Ignore query errors when no matching tabs exist.
  }
}

chrome.runtime.onInstalled.addListener(() => {
  injectOpenDuolingoTabs();
});

chrome.runtime.onStartup.addListener(() => {
  injectOpenDuolingoTabs();
});
