const { STORAGE_KEY, DEFAULT_SETTINGS } = globalThis.__duolingoHelperConfig;

async function loadSettings() {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return { ...DEFAULT_SETTINGS, ...(result[STORAGE_KEY] || {}) };
}

async function savePatch(patch) {
  const current = await loadSettings();
  await chrome.storage.local.set({ [STORAGE_KEY]: { ...current, ...patch } });
}

document.addEventListener("DOMContentLoaded", async () => {
  const settings = await loadSettings();

  const optEnabled = document.getElementById("opt-enabled");
  const optBlur = document.getElementById("opt-blur");
  const optShowIdle = document.getElementById("opt-show-idle");
  const optDock = document.getElementById("opt-dock");
  const optTheme = document.getElementById("opt-theme");
  const resetPos = document.getElementById("reset-pos");

  optEnabled.checked = settings.enabled;
  optBlur.checked = settings.blurAnswers;
  optShowIdle.checked = settings.showWhenIdle;
  optDock.value = settings.dockSide;
  optTheme.value = settings.theme;

  optEnabled.addEventListener("change", () => savePatch({ enabled: optEnabled.checked }));
  optBlur.addEventListener("change", () => savePatch({ blurAnswers: optBlur.checked }));
  optShowIdle.addEventListener("change", () => savePatch({ showWhenIdle: optShowIdle.checked }));
  optDock.addEventListener("change", () => savePatch({ dockSide: optDock.value, position: null }));
  optTheme.addEventListener("change", () => savePatch({ theme: optTheme.value }));
  resetPos.addEventListener("click", () => savePatch({ position: null, collapsed: false }));
});
